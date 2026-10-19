/** Transaction types that count as a distribution to investors (regular dividends + refi + return of capital). */
export const DISTRIBUTION_TYPES = new Set(["Distribution", "Refi", "Return of Capital"]);

export const PROCEED_TYPES = ["Distribution", "Refi", "Return of Capital", "Sale", "Exit"] as const;
export type ProceedType = (typeof PROCEED_TYPES)[number];

export const DEFAULT_PROCEED_TYPES: readonly ProceedType[] = ["Distribution", "Refi", "Return of Capital"];

export function isProceedType(type: string): type is ProceedType {
  return (PROCEED_TYPES as readonly string[]).includes(type);
}

export function isDistribution(type: string): boolean {
  return DISTRIBUTION_TYPES.has(type);
}
