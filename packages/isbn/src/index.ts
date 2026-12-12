/**
 * @readtab/isbn: clean, validate and convert ISBNs from messy sources (spreadsheets, CSV exports).
 *
 * Rules (readtab requirements DATA-1..3):
 * - The canonical form is ISBN-13. Valid ISBN-10s are converted.
 * - Hyphens, spaces, "ISBN" labels and spreadsheet wrappers such as ="0441172717" are stripped.
 * - Check digits are validated. Invalid values are never "fixed": they are returned with a
 *   reason so callers can keep the raw text, flag it, and not use it for matching.
 * - The original raw value is always returned unchanged.
 */

export type IsbnProblem =
  | "empty"
  | "scientific_notation" // e.g. 9.78044E+12: digits were lost by a spreadsheet; unrecoverable
  | "bad_characters"
  | "bad_length"
  | "bad_checksum"
  | "bad_prefix"; // 13 digits but not a 978/979 Bookland prefix

export type IsbnResult =
  | { valid: true; raw: string; isbn13: string; isbn10: string | null; source: "isbn10" | "isbn13" }
  | { valid: false; raw: string; problem: IsbnProblem; cleaned: string };

const DASHES = /[-\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g; // ASCII hyphen, Unicode hyphens/dashes, minus
const SPACES = /[\s\u00A0\u2007\u202F\uFEFF]/g;

/** Strips spreadsheet wrappers, labels, quotes, dashes and spaces. Does not validate. */
export function cleanIsbn(raw: string): string {
  // Repeat until stable so cleaning is idempotent (e.g. "ISBN ISBN 123").
  let s = raw;
  for (let i = 0; i < 8; i++) {
    const next = cleanOnce(s);
    if (next === s) return next;
    s = next;
  }
  return s;
}

function cleanOnce(raw: string): string {
  let s = raw.normalize("NFKC").trim();
  // Spreadsheet text-forcing wrappers: ="0441172717", '0441172717, "0441172717"
  for (let i = 0; i < 3; i++) {
    const before = s;
    s = s
      .replace(/^=\s*"(.*)"$/s, "$1")
      .replace(/^"(.*)"$/s, "$1")
      .replace(/^'/, "")
      .trim();
    if (s === before) break;
  }
  s = s.replace(/^isbn(?:[-\s]?1[03])?\s*[:#]?\s*/i, "");
  return s.replace(DASHES, "").replace(SPACES, "").toUpperCase();
}

export function isbn10CheckDigit(first9: string): string {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += (10 - i) * Number(first9[i]);
  const check = (11 - (sum % 11)) % 11;
  return check === 10 ? "X" : String(check);
}

export function isbn13CheckDigit(first12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += (i % 2 === 0 ? 1 : 3) * Number(first12[i]);
  return String((10 - (sum % 10)) % 10);
}

export function isbn10To13(isbn10: string): string {
  const core = "978" + isbn10.slice(0, 9);
  return core + isbn13CheckDigit(core);
}

/** ISBN-13 → ISBN-10, only possible for the 978 prefix. */
export function isbn13To10(isbn13: string): string | null {
  if (!isbn13.startsWith("978")) return null;
  const core = isbn13.slice(3, 12);
  return core + isbn10CheckDigit(core);
}

export function parseIsbn(raw: string): IsbnResult {
  const fail = (problem: IsbnProblem, cleaned: string): IsbnResult => ({
    valid: false,
    raw,
    problem,
    cleaned,
  });
  const cleaned = cleanIsbn(raw);
  if (cleaned === "") return fail("empty", cleaned);
  if (/^\d(?:[.,]\d+)?E\+?\d+$/.test(cleaned)) return fail("scientific_notation", cleaned);

  if (/^\d{9}[\dX]$/.test(cleaned)) {
    if (isbn10CheckDigit(cleaned.slice(0, 9)) !== cleaned[9]) return fail("bad_checksum", cleaned);
    return { valid: true, raw, isbn13: isbn10To13(cleaned), isbn10: cleaned, source: "isbn10" };
  }
  if (/^\d{13}$/.test(cleaned)) {
    if (!/^97[89]/.test(cleaned)) return fail("bad_prefix", cleaned);
    if (isbn13CheckDigit(cleaned.slice(0, 12)) !== cleaned[12])
      return fail("bad_checksum", cleaned);
    return { valid: true, raw, isbn13: cleaned, isbn10: isbn13To10(cleaned), source: "isbn13" };
  }
  if (/[^\dX]/.test(cleaned) || /X./.test(cleaned)) return fail("bad_characters", cleaned);
  return fail("bad_length", cleaned);
}

/**
 * Splits a field that may hold several ISBNs (DATA-3), e.g. "0441172717; 9780441172719",
 * and parses each. Duplicates of the same ISBN-13 are returned once.
 */
export function parseIsbnList(raw: string): IsbnResult[] {
  const parts = cleanWrapperOnly(raw)
    .split(/[;,|/\n]+/)
    .map((p) => p.trim())
    .filter((p) => p !== "");
  const seen = new Set<string>();
  const out: IsbnResult[] = [];
  for (const part of parts) {
    const r = parseIsbn(part);
    if (r.valid) {
      if (seen.has(r.isbn13)) continue;
      seen.add(r.isbn13);
    }
    out.push(r);
  }
  return out;
}

function cleanWrapperOnly(raw: string): string {
  return raw
    .trim()
    .replace(/^=\s*"(.*)"$/s, "$1")
    .replace(/^"(.*)"$/s, "$1");
}
