import { describe, expect, it } from "vitest";

import { EmployeeRow, suggestEmployee } from "../extract";

// Fictional names only.
const rows = (names: string[]) =>
  names.map((name, line) => ({ line, name, parts: [name], filled: 10 }) as unknown as EmployeeRow);

const roster = rows([
  "Layla Al Mansouri",
  "Omar Al Zaabi",
  "Omar Saeed",
  "Mariam Santos (HUC 2}",
  "Khalid Al-Ketbi {Admin)",
  "Alexander Grant",
]);

describe("suggestEmployee", () => {
  it.each([
    ["Omar Alzaabi", "Omar Al Zaabi"],
    ["Omar Al Zaabi", "Omar Al Zaabi"],
    ["Omar Al-Zaabi", "Omar Al Zaabi"],
    ["omar elzaabi", "Omar Al Zaabi"],
    ["Layla Almansouri", "Layla Al Mansouri"],
    ["Khalid Alketbi", "Khalid Al-Ketbi {Admin)"],
    ["Mariam Santos", "Mariam Santos (HUC 2}"],
    ["Alexander Grant", "Alexander Grant"],
  ])("matches %s to %s", (account, rowName) => {
    expect(suggestEmployee(roster, account)?.name).toBe(rowName);
  });

  it("does not guess between two people with the same first name", () => {
    expect(suggestEmployee(roster, "Omar")).toBeNull();
  });

  it("does not match a different family name", () => {
    expect(suggestEmployee(roster, "Omar Alketbi")).toBeNull();
  });
});
