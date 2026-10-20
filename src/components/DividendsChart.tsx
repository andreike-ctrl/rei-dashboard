import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatCurrency } from "@/lib/format";
import {
  DEFAULT_PROCEED_TYPES,
  PROCEED_TYPES,
  isProceedType,
  type ProceedType,
} from "@/lib/transactionTypes";
import type { Transaction } from "@/types/database";

interface DividendsChartProps {
  transactions: Transaction[];
  vo2Raise?: number | null;
  selectedTypes?: ReadonlySet<ProceedType>;
  onToggleType?: (type: ProceedType) => void;
  embedded?: boolean;
}

type AmountsByType = Record<ProceedType, number>;

interface ChartDataPoint extends AmountsByType {
  label: string;
  sortKey: string;
  amount: number;
  yield?: number;
}

const TYPE_COLORS: Record<ProceedType, string> = {
  Distribution: "#1e40af",
  Refi: "#d97706",
  "Return of Capital": "#0d9488",
  Sale: "#7c3aed",
  Exit: "#be123c",
};

function emptyAmounts(): AmountsByType {
  return { Distribution: 0, Refi: 0, "Return of Capital": 0, Sale: 0, Exit: 0 };
}

function formatHalf(dateStr: string): { label: string; sortKey: string } {
  const date = new Date(dateStr + "T00:00:00");
  const half = date.getMonth() < 6 ? 1 : 2;
  const year = date.getFullYear();
  return { label: `H${half} ${year}`, sortKey: `${year}-${half}` };
}

function buildHalfYearProceeds(
  transactions: Transaction[],
  selectedTypes: ReadonlySet<ProceedType>
): ChartDataPoint[] {
  const byHalf = new Map<string, ChartDataPoint>();

  for (const transaction of transactions) {
    if (!isProceedType(transaction.type) || !selectedTypes.has(transaction.type)) continue;
    const { label, sortKey } = formatHalf(transaction.date);
    const existing = byHalf.get(sortKey) ?? { label, sortKey, ...emptyAmounts(), amount: 0 };
    existing[transaction.type] += transaction.cash_amount;
    existing.amount += transaction.cash_amount;
    byHalf.set(sortKey, existing);
  }

  return Array.from(byHalf.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
}

function formatYAxisTick(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(0)}K`;
  return `$${value}`;
}

export function DividendsChart({
  transactions,
  vo2Raise,
  selectedTypes: controlledSelectedTypes,
  onToggleType,
  embedded = false,
}: DividendsChartProps) {
  const [localSelectedTypes, setLocalSelectedTypes] = useState<Set<ProceedType>>(
    () => new Set(DEFAULT_PROCEED_TYPES)
  );
  const selectedTypes = controlledSelectedTypes ?? localSelectedTypes;
  const handleToggleType = (type: ProceedType) => {
    if (onToggleType) {
      onToggleType(type);
      return;
    }
    setLocalSelectedTypes((current) => {
      const next = new Set(current);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };
  const data = buildHalfYearProceeds(transactions, selectedTypes).map((point) => ({
    ...point,
    yield: vo2Raise ? point.amount / vo2Raise : undefined,
  }));
  const visibleTypes = PROCEED_TYPES.filter((type) => selectedTypes.has(type));

  const content = (
    <>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Investor Proceeds Over Time</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">Filters also apply to the table below.</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2" aria-label="Proceeds types">
            {PROCEED_TYPES.map((type) => {
              const selected = selectedTypes.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleToggleType(type)}
                  className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                    selected
                      ? "border-border bg-secondary text-foreground"
                      : "border-border/70 bg-background text-muted-foreground opacity-60"
                  }`}
                >
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: selected ? TYPE_COLORS[type] : "#94a3b8" }}
                  />
                  {type}
                </button>
              );
            })}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No proceeds match the selected types.</p>
        ) : (
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                />
                <YAxis
                  tickFormatter={formatYAxisTick}
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  tickLine={false}
                  axisLine={false}
                  width={70}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const point = payload[0].payload as ChartDataPoint;
                    return (
                      <div className="rounded-lg border border-border bg-background px-3 py-2 shadow-md">
                        <p className="text-xs font-medium text-muted-foreground">{point.label}</p>
                        <p className="text-sm font-semibold text-foreground">{formatCurrency(point.amount)}</p>
                        {visibleTypes.map((type) => (
                          <p key={type} className="text-xs text-muted-foreground">
                            {type}: {formatCurrency(point[type])}
                          </p>
                        ))}
                        {point.yield != null && (
                          <p className="text-xs text-muted-foreground">
                            Proceeds / Raise: {(point.yield * 100).toFixed(2)}%
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                {visibleTypes.map((type) => (
                  <Bar
                    key={type}
                    dataKey={type}
                    stackId="proceeds"
                    fill={TYPE_COLORS[type]}
                    radius={0}
                    maxBarSize={48}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </>
  );

  return embedded ? <div>{content}</div> : <Card>{content}</Card>;
}
