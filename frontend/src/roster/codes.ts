// Roster shift codes are kept exactly as the roster writes them.
//
// The old importer mapped X -> "OFF", AL -> an "off" shift with an
// "Annual Leave" note, and silently dropped anything it did not know. Here the
// code that is stored and shown is always the code that was read; the calendar
// colour bucket is a separate, display-only concern.

/**
 * The shift codes the app works with, as written on the hospital rosters:
 * day shifts (D, DE, DL, D8, D10, D12), night shifts (N, NE, NL), day off
 * (X) and leave (AL, XL). They are the one-tap choices in the review screen
 * and the only codes accepted without asking; anything else is kept as read
 * but must be confirmed by the user.
 */
export const KNOWN_CODES = ["D", "N", "X", "AL", "XL", "DE", "DL", "NE", "NL", "D8", "D10", "D12"] as const;

export const RECOGNISED_CODES: readonly string[] = KNOWN_CODES;

/**
 * Characters a text reader commonly returns in place of the one written, for
 * the letters and digits used in the codes above ("D8" read as "DS", "D10"
 * as "DIO", "D12" as "D1Z").
 */
const LOOK_ALIKES: Record<string, string[]> = {
  S: ["8"],
  B: ["8"],
  O: ["0", "D"],
  Q: ["0", "D"],
  "0": ["D"],
  I: ["1", "L"],
  "1": ["L"],
  "7": ["1"],
  Z: ["2"],
  F: ["E"],
  H: ["N"],
  K: ["X"],
  Y: ["X"],
};

/**
 * The one shift code a reading must have been, when it is not a code itself
 * but becomes exactly one code by swapping look-alike characters. Null when
 * no code or more than one code fits.
 */
export function matchShiftCode(reading: string, codes: readonly string[] = RECOGNISED_CODES): string | null {
  const text = reading.toUpperCase();
  if (codes.includes(text)) return text;
  const fits = codes.filter(
    (code) =>
      code.length === text.length &&
      [...text].every((ch, i) => ch === code[i] || (LOOK_ALIKES[ch] ?? []).includes(code[i])),
  );
  return fits.length === 1 ? fits[0] : null;
}

export type CodeReading = {
  /** Code as written (letters/digits only, upper-cased), or null if unreadable. */
  code: string | null;
  /** Exactly what the reader returned, for the "Read as" line. */
  raw: string;
  /** Reasons the user must confirm this value before it can be imported. */
  issues: string[];
};

const MAX_CODE_LENGTH = 6;

/**
 * Turn the text read from one cell into a roster code without changing its
 * meaning. Only whitespace and stray punctuation (OCR specks, quote marks) are
 * removed; letters are never substituted for other letters and abbreviations
 * are never expanded. Anything outside the known set is kept as read but
 * flagged so it cannot be imported unchecked.
 */
export function readCode(raw: string, knownCodes: readonly string[] = RECOGNISED_CODES): CodeReading {
  const text = String(raw ?? "");
  const trimmed = text.trim();
  if (!trimmed) return { code: null, raw: text, issues: [] };
  const compact = trimmed.replace(/\s+/g, "");
  const cleaned = compact.replace(/[^0-9A-Za-z]/g, "");
  const issues: string[] = [];
  if (!cleaned) {
    return { code: null, raw: text, issues: ["Cell has marks but no readable code."] };
  }
  if (cleaned.length > MAX_CODE_LENGTH) {
    return { code: null, raw: text, issues: [`"${trimmed}" is not a roster code.`] };
  }
  let code = cleaned.toUpperCase();
  if (cleaned !== compact) issues.push(`Read as "${trimmed}"; extra marks were ignored.`);
  // Rosters write codes in capitals; a lower-case reading ("x", "aL") is a
  // sign the recogniser was unsure, so it is never accepted unchecked.
  if (/[a-z]/.test(cleaned)) issues.push(`Read as "${trimmed}" (lower case); confirm the code.`);
  if (!knownCodes.includes(code)) {
    // Only the roster's own codes are used, so a reading that is one of them
    // with look-alike characters ("DS" for "D8") is that code. The original
    // reading stays in `raw` for the "Read as" line.
    const matched = /[a-z]/.test(cleaned) ? null : matchShiftCode(code, knownCodes);
    if (matched) code = matched;
    else issues.push(`"${code}" is not a recognised code; confirm it.`);
  }
  return { code, raw: text, issues };
}

/** Code typed by the user in the review screen. */
export function normaliseTypedCode(value: string): string | null {
  const cleaned = value.replace(/\s+/g, "").replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  return cleaned && cleaned.length <= MAX_CODE_LENGTH ? cleaned : null;
}

const DAY_CODES = new Set(["D", "DE", "DL", "D8", "D10", "D12"]);
const NIGHT_CODES = new Set(["N", "NE", "NL"]);

/**
 * Calendar colour bucket for a code. This only picks the chip colour; the
 * label shown everywhere is the code itself. Day shifts (D, DE, DL, D8, D10,
 * D12) are day, night shifts (N, NE, NL) are night; X, AL, XL and anything
 * else are shown in the neutral colour with their own label.
 */
export function codeToCalendarType(code: string): "day" | "night" | "off" {
  if (DAY_CODES.has(code)) return "day";
  if (NIGHT_CODES.has(code)) return "night";
  return "off";
}
