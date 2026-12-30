import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ENTRY_RULES, prepareEntry } from "@/lib/transactionEntry";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import type { Property, Investor, Client } from "@/types/database";

const signedCash = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", signDisplay: "exceptZero",
});
const signedUnits = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 4, signDisplay: "exceptZero",
});

function TransactionSummary({ cash_amount, units }: { cash_amount: number; units: number | null }) {
  return (
    <div className="mt-1 flex flex-wrap gap-x-6 gap-y-1 text-sm tabular-nums">
      <span>Investor cash flow: <strong>{signedCash.format(cash_amount)}</strong></span>
      <span>{units == null ? "No unit change" : (
        <>{units > 0 ? "Units added" : "Units removed"}: <strong>{signedUnits.format(units)}</strong></>
      )}</span>
    </div>
  );
}

const inputClass =
  "h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1";

interface TransactionInputFormProps {
  properties: Property[];
  investors: Investor[];
  clients: Client[];
}

export function TransactionInputForm({
  properties,
  investors,
  clients,
}: TransactionInputFormProps) {
  const [propertyId, setPropertyId] = useState<number | null>(null);
  const [investorId, setInvestorId] = useState<number | null>(null);
  const [type, setType] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [cashAmount, setCashAmount] = useState("");
  const [units, setUnits] = useState("");
  const [redeem, setRedeem] = useState(false);
  const [navPerUnit, setNavPerUnit] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const clientMap = new Map(clients.map((c) => [c.client_id, c]));

  const entry = prepareEntry(type, cashAmount, units, navPerUnit, redeem);
  const isValid = propertyId != null && investorId != null && date !== "" && entry?.values != null;

  async function handleSubmit() {
    if (!isValid || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    const row = {
      date,
      investor_id: investorId,
      property_id: propertyId,
      type,
      ...entry.values,
      notes: notes || null,
    };

    const { error } = await supabase.from("transactions").insert([row]);

    if (error) {
      setSubmitError(error.message);
    } else {
      setSubmitted(true);
    }

    setSubmitting(false);
  }

  function handleReset() {
    setPropertyId(null);
    setInvestorId(null);
    setType("");
    setDate(new Date().toISOString().slice(0, 10));
    setCashAmount("");
    setUnits("");
    setRedeem(false);
    setNavPerUnit("");
    setNotes("");
    setSubmitError(null);
    setSubmitted(false);
  }

  if (submitted && entry?.values) {
    const investor = investors.find((i) => i.investor_id === investorId);
    const property = properties.find((p) => p.property_id === propertyId);

    return (
      <Card>
        <CardContent className="py-12 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h3 className="mt-4 text-lg font-semibold text-foreground">
            Transaction Submitted
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {type} for{" "}
            {investor?.name ?? "Unknown"} in {property?.name ?? "Unknown"}.
          </p>
          <div className="flex justify-center">
            <TransactionSummary {...entry.values} />
          </div>
          <button
            onClick={handleReset}
            style={{ paddingLeft: "2.5rem", paddingRight: "2.5rem" }}
            className="mt-6 h-10 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Enter Another Transaction
          </button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New Transaction</CardTitle>
        <p className="text-sm text-muted-foreground">
          Enter positive amounts and units. The transaction type sets the signs automatically.
        </p>
      </CardHeader>
      <CardContent>
        <fieldset disabled={submitting} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="transaction-property" className="mb-1.5 block text-sm font-medium text-foreground">
              Property
            </label>
            <select
              id="transaction-property"
              value={propertyId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                setPropertyId(val ? parseInt(val, 10) : null);
              }}
              className={inputClass}
            >
              <option value="">Select a property...</option>
              {properties.map((p) => (
                <option key={p.property_id} value={p.property_id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="transaction-investor" className="mb-1.5 block text-sm font-medium text-foreground">
              Investor
            </label>
            <select
              id="transaction-investor"
              value={investorId ?? ""}
              onChange={(e) => {
                const val = e.target.value;
                setInvestorId(val ? parseInt(val, 10) : null);
              }}
              className={inputClass}
            >
              <option value="">Select an investor...</option>
              {investors.map((inv) => {
                const client = clientMap.get(inv.client_id);
                return (
                  <option key={inv.investor_id} value={inv.investor_id}>
                    {inv.name}
                    {client ? ` (${client.name})` : ""}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label htmlFor="transaction-type" className="mb-1.5 block text-sm font-medium text-foreground">
              Transaction Type
            </label>
            <select
              id="transaction-type"
              value={type}
              onChange={(e) => {
                const next = e.target.value;
                setType(next);
                setRedeem(false);
                setUnits("");
                if (!ENTRY_RULES.find(rule => rule.type === next)?.cash) setCashAmount("");
                setSubmitError(null);
              }}
              className={inputClass}
            >
              <option value="">Select type...</option>
              {ENTRY_RULES.map(({ type: t }) => (
                <option key={t} value={t}>
                  {t === "Interest" ? "Interest received" : t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="transaction-date" className="mb-1.5 block text-sm font-medium text-foreground">
              Date
            </label>
            <input
              id="transaction-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="transaction-cash" className="mb-1.5 block text-sm font-medium text-foreground">
              Cash Amount {entry && (entry.rule.cash < 0 ? "(paid)" : entry.rule.cash > 0 ? "(received)" : "(none)")}
            </label>
            <input
              id="transaction-cash"
              inputMode="decimal"
              disabled={!entry?.rule.cash}
              aria-required={!!entry?.rule.cash}
              aria-invalid={entry?.cashError}
              placeholder="0.00"
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
              className={inputClass + " disabled:opacity-50"}
            />
            {entry?.cashError && <p role="alert" className="mt-1 text-xs text-red-600">Enter a positive amount with up to 2 decimals, e.g. 58000.00.</p>}
          </div>

          <div>
            <label htmlFor="transaction-units" className="mb-1.5 block text-sm font-medium text-foreground">
              Units
              <span className="ml-1 font-normal text-muted-foreground">
                {entry && !entry.useUnits && "(none)"}
                {entry?.useUnits && (entry.removeUnits ? "(removed)" : entry.unitsRequired ? "(added)" : "(only if issued)")}
              </span>
            </label>
            <input
              id="transaction-units"
              inputMode="decimal"
              disabled={!entry?.useUnits}
              aria-required={entry?.unitsRequired}
              aria-invalid={entry?.unitsError}
              placeholder="—"
              value={units}
              onChange={(e) => setUnits(e.target.value)}
              className={inputClass + " disabled:opacity-50"}
            />
            {entry?.rule.units === "redemption" && (
              <label className="mt-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={redeem} onChange={e => {
                  setRedeem(e.target.checked);
                  setUnits("");
                }} />
                This payment also redeems units
              </label>
            )}
            {entry?.unitsError && <p role="alert" className="mt-1 text-xs text-red-600">Enter positive units with up to 4 decimals.</p>}
          </div>

          <div>
            <label htmlFor="transaction-nav" className="mb-1.5 block text-sm font-medium text-foreground">
              NAV per Unit
              <span className="ml-1 font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <input
              id="transaction-nav"
              inputMode="decimal"
              aria-invalid={entry?.navError}
              placeholder="—"
              value={navPerUnit}
              onChange={(e) => setNavPerUnit(e.target.value)}
              className={inputClass}
            />
            {entry?.navError && <p role="alert" className="mt-1 text-xs text-red-600">Enter zero or a positive NAV with up to 4 decimals.</p>}
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="transaction-notes" className="mb-1.5 block text-sm font-medium text-foreground">
              Notes
              <span className="ml-1 font-normal text-muted-foreground">
                (optional)
              </span>
            </label>
            <input
              id="transaction-notes"
              type="text"
              placeholder="e.g. Q4 2024 capital call"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>
        </fieldset>

        {entry && (
          <div aria-live="polite" className="mt-5 rounded-md border border-border bg-muted/40 px-4 py-3">
            <h4 className="text-sm font-medium">Transaction preview · {type}</h4>
            {entry.values ? <TransactionSummary {...entry.values} /> : (
              <p className="mt-1 text-sm text-muted-foreground">
                {entry.rule.cash === 0 ? "No cash changes hands." : entry.rule.cash < 0 ? "The investor pays cash." : "The investor receives cash."}
                {" "}{entry.useUnits ? (entry.removeUnits ? "Enter the units removed." : entry.unitsRequired ? "Enter the units added." : "Enter units only if issued.") : "No unit change."}
              </p>
            )}
          </div>
        )}

        {submitError && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            Failed to submit: {submitError}
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={!isValid || submitting}
          style={{ paddingLeft: "2.5rem", paddingRight: "2.5rem" }}
          className="mt-6 h-10 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitting ? "Submitting..." : "Submit Transaction"}
        </button>
      </CardContent>
    </Card>
  );
}
