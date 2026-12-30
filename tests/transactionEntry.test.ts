import assert from "node:assert/strict";
import test from "node:test";
import { ENTRY_RULES, prepareEntry, UNIT_TRANSACTION_TYPES } from "../src/lib/transactionEntry.ts";

test("each type signs the investor's cash and units, ignoring disabled inputs", () => {
  const cases: [string, number, number | null][] = [
    ["Funding", -58000, 500],
    ["Capital Call", -58000, 500],
    ["Purchase", -58000, 500],
    ["Sale", 58000, -500],
    ["Shares Awarded", 0, 500],
    ["Distribution", 58000, null],
    ["Exit", 58000, -500],
    ["Refi", 58000, null],
    ["Return of Capital", 58000, null],
    ["Management Fee", -58000, null],
    ["Interest", 58000, null],
  ];
  assert.equal(cases.length, ENTRY_RULES.length);
  for (const [type, cash_amount, units] of cases) {
    assert.deepEqual(prepareEntry(type, "58000", "500", "116")?.values,
      { cash_amount, units, nav_per_unit: 116 }, type);
    if (units !== null) assert.ok(UNIT_TRANSACTION_TYPES.has(type));
  }
});

test("only explicit redemptions remove units from a payment", () => {
  for (const type of ["Return of Capital", "Distribution"]) {
    assert.ok(UNIT_TRANSACTION_TYPES.has(type));
    assert.equal(prepareEntry(type, "10", "", "", true)?.values, null);
    assert.deepEqual(prepareEntry(type, "10", "0.1257", "", true)?.values,
      { cash_amount: 10, units: -0.1257, nav_per_unit: null });
  }
});

test("requires the applicable fields, including units for purchases and sales", () => {
  assert.equal(prepareEntry("", "10", "1", ""), null);
  for (const type of ["Purchase", "Sale", "Funding", "Shares Awarded", "Exit"]) {
    assert.equal(prepareEntry(type, "10", "", "")?.values, null);
  }
  assert.deepEqual(prepareEntry("Capital Call", "10.24", "", "")?.values,
    { cash_amount: -10.24, units: null, nav_per_unit: null });
  assert.deepEqual(prepareEntry("Shares Awarded", "", "1", "0")?.values,
    { cash_amount: 0, units: 1, nav_per_unit: 0 });
});

test("rejects invalid inputs rather than changing signs twice or rounding silently", () => {
  for (const bad of ["", "-500", "0", "1e2", "NaN", "Infinity", "1.23456", "12x", " "]) {
    assert.equal(prepareEntry("Purchase", bad, "1", "")?.values, null);
    assert.equal(prepareEntry("Sale", "10", bad, "")?.values, null);
  }
  assert.equal(prepareEntry("Purchase", "0.001", "1", "")?.values, null);
  assert.equal(prepareEntry("Sale", "10", "1", "-1")?.values, null);
});
