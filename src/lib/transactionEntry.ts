// Signs are from the investor's perspective. A redemption is cash-only
// unless the operator explicitly confirms that units were retired.
interface EntryRule {
  type: string;
  cash: -1 | 0 | 1;
  units: "add" | "optionalAdd" | "remove" | "redemption" | "none";
}

export const ENTRY_RULES: readonly EntryRule[] = [
  { type: "Funding", cash: -1, units: "add" },
  { type: "Capital Call", cash: -1, units: "optionalAdd" },
  { type: "Purchase", cash: -1, units: "add" },
  { type: "Sale", cash: 1, units: "remove" },
  { type: "Shares Awarded", cash: 0, units: "add" },
  { type: "Distribution", cash: 1, units: "redemption" },
  { type: "Exit", cash: 1, units: "remove" },
  { type: "Refi", cash: 1, units: "none" },
  { type: "Return of Capital", cash: 1, units: "redemption" },
  { type: "Management Fee", cash: -1, units: "none" },
  { type: "Interest", cash: 1, units: "none" },
];

export const UNIT_TRANSACTION_TYPES = new Set(
  ENTRY_RULES.filter(rule => rule.units !== "none").map(rule => rule.type)
);

function validDecimal(value: string, places: number, allowZero = false) {
  const n = Number(value);
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) &&
    (value.split(".")[1]?.length ?? 0) <= places &&
    n * 10 ** places <= Number.MAX_SAFE_INTEGER &&
    (allowZero ? n >= 0 : n > 0);
}

// Build the preview and the database fields together, never from separate sign rules.
export function prepareEntry(type: string, cash: string, units: string, nav: string, redeem = false) {
  const rule = ENTRY_RULES.find(item => item.type === type);
  if (!rule) return null;

  const useUnits = rule.units !== "none" && (rule.units !== "redemption" || redeem);
  const unitsRequired = useUnits && rule.units !== "optionalAdd";
  const removeUnits = rule.units === "remove" || rule.units === "redemption";
  const cashError = rule.cash !== 0 && cash !== "" && !validDecimal(cash, 2);
  const unitsError = useUnits && units !== "" && !validDecimal(units, 4);
  const navError = nav !== "" && !validDecimal(nav, 4, true);
  const incomplete = (rule.cash !== 0 && !cash) || (unitsRequired && !units);

  const values = incomplete || cashError || unitsError || navError ? null : {
    cash_amount: rule.cash === 0 ? 0 : rule.cash * Number(cash),
    units: useUnits && units ? (removeUnits ? -1 : 1) * Number(units) : null,
    nav_per_unit: nav ? Number(nav) : null,
  };
  return { rule, useUnits, unitsRequired, removeUnits, cashError, unitsError, navError, values };
}
