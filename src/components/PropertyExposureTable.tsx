import { useMemo } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatCurrency, formatMultiple, formatPercent } from "@/lib/format";
import { investmentIrr } from "@/lib/xirr";
import { downloadCsv } from "@/lib/csv";
import { isDistribution } from "@/lib/transactionTypes";
import type { Transaction, Investor, Property, Valuation } from "@/types/database";

const FUNDING_TYPES = new Set(["Capital Call", "Funding", "Purchase"]);
const UNIT_TRANSACTION_TYPES = new Set([
  "Capital Call",
  "Funding",
  "Purchase",
  "Sale",
  "Shares Awarded",
  "Distribution",
]);

interface PropertyExposureTableProps {
  portfolioIrr: number | null;
  investors: Investor[];
  transactions: Transaction[];
  properties: Property[];
  valuations: Valuation[];
}

interface ExposureRow {
  propertyId: number;
  propertyName: string;
  investmentDate: string | null;
  ownershipPercent: number;
  capitalInvested: number;
  currentNav: number;
  dividends: number;
  otherProceeds: number;
  moic: number | null;
  irr: number | null;
  profitLoss: number;
}

export function PropertyExposureTable({
  portfolioIrr,
  investors,
  transactions,
  properties,
  valuations,
}: PropertyExposureTableProps) {
  const { rows, totals } = useMemo(() => {
    const investorIds = new Set(investors.map((i) => i.investor_id));
    const clientTxns = transactions.filter((t) => investorIds.has(t.investor_id));

    const propertyMap = new Map(properties.map((p) => [p.property_id, p]));

    // Latest valuation per property (valuations should be sorted desc by date)
    const latestVal = new Map<number, Valuation>();
    for (const v of valuations) {
      if (!latestVal.has(v.property_id)) {
        latestVal.set(v.property_id, v);
      }
    }

    // Aggregate by property
    const byProperty = new Map<
      number,
      { transactions: Transaction[]; units: number; capitalInvested: number; dividends: number; otherProceeds: number }
    >();

    for (const t of clientTxns) {
      let entry = byProperty.get(t.property_id);
      if (!entry) {
        entry = { transactions: [], units: 0, capitalInvested: 0, dividends: 0, otherProceeds: 0 };
        byProperty.set(t.property_id, entry);
      }

      entry.transactions.push(t);
      if (FUNDING_TYPES.has(t.type)) {
        entry.capitalInvested += -t.cash_amount;
      } else if (isDistribution(t.type)) {
        entry.dividends += t.cash_amount;
      } else {
        // Sale, or any other non-funding/non-distribution cash flow
        entry.otherProceeds += t.cash_amount;
      }

      if (UNIT_TRANSACTION_TYPES.has(t.type) && t.units != null) {
        entry.units += t.units;
      }
    }

    const result: ExposureRow[] = [];

    for (const [propId, entry] of byProperty) {
      const prop = propertyMap.get(propId);
      const val = latestVal.get(propId);
      const navPerUnit = val?.nav_per_unit ?? 0;
      const unitsOutstanding = val?.units_outstanding ?? 0;
      const currentNav = entry.units * navPerUnit;
      const totalValue = currentNav + entry.dividends + entry.otherProceeds;
      const moic =
        entry.capitalInvested > 0 ? totalValue / entry.capitalInvested : null;
      const profitLoss = totalValue - entry.capitalInvested;

      result.push({
        propertyId: propId,
        propertyName: prop?.name ?? `Property #${propId}`,
        investmentDate: prop?.investment_date ?? null,
        ownershipPercent:
          unitsOutstanding > 0 ? entry.units / unitsOutstanding : 0,
        capitalInvested: entry.capitalInvested,
        currentNav,
        dividends: entry.dividends,
        otherProceeds: entry.otherProceeds,
        moic,
        irr: entry.units !== 0 && val?.nav_per_unit == null
          ? null
          : investmentIrr(entry.transactions, currentNav, val?.date),
        profitLoss,
      });
    }

    result.sort((a, b) => {
      if (!a.investmentDate && !b.investmentDate) return 0;
      if (!a.investmentDate) return 1;
      if (!b.investmentDate) return -1;
      return a.investmentDate.localeCompare(b.investmentDate);
    });

    const totalCapital = result.reduce((s, r) => s + r.capitalInvested, 0);
    const totalNav = result.reduce((s, r) => s + r.currentNav, 0);
    const totalDiv = result.reduce((s, r) => s + r.dividends, 0);
    const totalOther = result.reduce((s, r) => s + r.otherProceeds, 0);
    const totalValueAll = totalNav + totalDiv + totalOther;
    const totalMoic = totalCapital > 0 ? totalValueAll / totalCapital : null;
    const totalPL = totalValueAll - totalCapital;

    return {
      rows: result,
      totals: {
        capitalInvested: totalCapital,
        currentNav: totalNav,
        dividends: totalDiv,
        otherProceeds: totalOther,
        moic: totalMoic,
        profitLoss: totalPL,
      },
    };
  }, [investors, transactions, properties, valuations]);

  if (rows.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Property Exposure</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="py-8 text-center text-sm text-muted-foreground">
            No property exposure data available.
          </p>
        </CardContent>
      </Card>
    );
  }

  function handleDownload() {
    downloadCsv(
      "property-exposure.csv",
      ["Property", "Ownership %", "Capital Invested", "Current NAV", "Distributions", "Other Proceeds", "Est. MOIC", "Est. IRR", "Profit / Loss"],
      [
        ...rows.map((r) => [
          r.propertyName,
          (r.ownershipPercent * 100).toFixed(2) + "%",
          r.capitalInvested,
          r.currentNav,
          r.dividends,
          r.otherProceeds,
          r.moic != null ? r.moic.toFixed(2) + "x" : "",
          r.irr != null ? formatPercent(r.irr) : "",
          r.profitLoss,
        ]),
        ["Total", "", totals.capitalInvested, totals.currentNav, totals.dividends, totals.otherProceeds, totals.moic != null ? totals.moic.toFixed(2) + "x" : "", portfolioIrr != null ? formatPercent(portfolioIrr) : "", totals.profitLoss],
      ]
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Property Exposure</CardTitle>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full bg-blue-800" /> 5–6 years</span>
            <span className="flex items-center gap-1.5"><span className="inline-block h-2 w-2 rounded-full bg-green-600" /> 6+ years</span>
          </div>
        </div>
        <button onClick={handleDownload} className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary/60 transition-colors border border-border">
          <Download className="h-3.5 w-3.5" /> CSV
        </button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 pr-4 text-left font-medium text-muted-foreground">
                  Property
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Ownership
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Capital Invested
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Current NAV
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Distributions
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Other Proceeds
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Est. MOIC
                </th>
                <th className="pb-3 pr-4 text-right font-medium text-muted-foreground">
                  Est. IRR
                </th>
                <th className="pb-3 text-right font-medium text-muted-foreground">
                  Profit / Loss
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.propertyId}
                  className="border-b border-border/50 last:border-0"
                >
                  <td className="py-3 pr-4 font-medium text-foreground">
                    <Link
                      to={`/property/${row.propertyId}`}
                      className="hover:underline"
                    >
                      {row.propertyName}
                      {row.investmentDate && (() => {
                        const invested = new Date(row.investmentDate);
                        const now = new Date();
                        const sixYearsAgo = new Date(now); sixYearsAgo.setFullYear(now.getFullYear() - 6);
                        const fiveYearsAgo = new Date(now); fiveYearsAgo.setFullYear(now.getFullYear() - 5);
                        const color = invested <= sixYearsAgo
                          ? "text-green-600 dark:text-green-400"
                          : invested <= fiveYearsAgo
                          ? "text-blue-800 dark:text-blue-400"
                          : "text-muted-foreground";
                        const vintage = invested.toLocaleString("en-US", { month: "short", year: "numeric" });
                        return (
                          <span className={`ml-1.5 font-normal ${color}`}>
                            ({vintage})
                          </span>
                        );
                      })()}
                    </Link>
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {(row.ownershipPercent * 100).toFixed(1)}%
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatCurrency(row.capitalInvested)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatCurrency(row.currentNav)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatCurrency(row.dividends)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatCurrency(row.otherProceeds)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatMultiple(row.moic)}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatPercent(row.irr)}
                  </td>
                  <td
                    className={`py-3 text-right tabular-nums font-medium ${
                      row.profitLoss >= 0
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {formatCurrency(row.profitLoss)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border">
                <td className="pt-3 pr-4 font-semibold text-foreground">
                  Total
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground" />
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatCurrency(totals.capitalInvested)}
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatCurrency(totals.currentNav)}
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatCurrency(totals.dividends)}
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatCurrency(totals.otherProceeds)}
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatMultiple(totals.moic)}
                </td>
                <td className="pt-3 pr-4 text-right font-semibold tabular-nums text-foreground">
                  {formatPercent(portfolioIrr)}
                </td>
                <td
                  className={`pt-3 text-right font-semibold tabular-nums ${
                    totals.profitLoss >= 0
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {formatCurrency(totals.profitLoss)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
