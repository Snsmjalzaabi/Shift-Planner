import { describe, expect, it } from "vitest";

import { codeToCalendarType, KNOWN_CODES, matchShiftCode, normaliseTypedCode, readCode } from "../codes";

describe("roster codes are preserved exactly", () => {
  it.each(["D", "N", "X", "AL", "XL", "DE", "DL", "NE", "NL", "D8", "D10", "D12"])("%s stays %s", (code) => {
    expect(readCode(code)).toEqual({ code, raw: code, issues: [] });
  });

  it("never turns X into Off or expands abbreviations", () => {
    expect(readCode("X").code).toBe("X");
    expect(readCode("AL").code).toBe("AL");
    expect(readCode(" XL ").code).toBe("XL");
  });

  it("treats an empty cell as blank, not as a day off", () => {
    expect(readCode("")).toEqual({ code: null, raw: "", issues: [] });
    expect(readCode("   ").code).toBeNull();
  });

  it("keeps unknown codes as read but flags them", () => {
    const r = readCode("SL");
    expect(r.code).toBe("SL");
    expect(r.issues.join(" ")).toMatch(/not a recognised code/);
  });

  it("flags punctuation noise and lower-case readings instead of trusting them", () => {
    expect(readCode("N\"").issues.length).toBeGreaterThan(0);
    expect(readCode("x").issues.join(" ")).toMatch(/lower case/);
    expect(readCode("aL").issues.join(" ")).toMatch(/lower case/);
  });

  it("rejects text that cannot be a code", () => {
    expect(readCode("Aisha Rahman").code).toBeNull();
    expect(readCode("~").code).toBeNull();
  });

  it("day and night shift codes pick the day / night colour; the label is always the code", () => {
    for (const code of ["D", "DE", "DL", "D8", "D10", "D12"]) expect(codeToCalendarType(code)).toBe("day");
    for (const code of ["N", "NE", "NL"]) expect(codeToCalendarType(code)).toBe("night");
    for (const code of ["X", "AL", "XL", "SL"]) expect(codeToCalendarType(code)).toBe("off");
  });

  it("normalises codes typed in the review screen", () => {
    expect(normaliseTypedCode(" xl ")).toBe("XL");
    expect(normaliseTypedCode("")).toBeNull();
  });
});

describe("the hospital's shift codes", () => {
  it("are exactly the roster's codes", () => {
    expect([...KNOWN_CODES]).toEqual(["D", "N", "X", "AL", "XL", "DE", "DL", "NE", "NL", "D8", "D10", "D12"]);
  });

  it.each([
    ["DS", "D8"],
    ["DB", "D8"],
    ["DIO", "D10"],
    ["D1O", "D10"],
    ["D1Z", "D12"],
    ["DI2", "D12"],
    ["NI", "NL"],
    ["DI", "DL"],
    ["DF", "DE"],
    ["NF", "NE"],
    ["AI", "AL"],
    ["XI", "XL"],
  ])("reads %s as %s and keeps the original reading", (reading, code) => {
    const r = readCode(reading);
    expect(r.code).toBe(code);
    expect(r.raw).toBe(reading);
    expect(r.issues).toEqual([]);
  });

  it("does not guess when no code or more than one code fits", () => {
    expect(matchShiftCode("SL")).toBeNull();
    expect(matchShiftCode("D9")).toBeNull();
    expect(readCode("SL").issues.join(" ")).toMatch(/not a recognised code/);
  });

  it("does not correct lower-case readings, which stay flagged", () => {
    const r = readCode("ds");
    expect(r.issues.join(" ")).toMatch(/lower case/);
  });
});
