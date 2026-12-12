import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  cleanIsbn,
  isbn10CheckDigit,
  isbn10To13,
  isbn13CheckDigit,
  isbn13To10,
  parseIsbn,
  parseIsbnList,
} from "./index.js";

// Known-good pairs: Dune (Ace 1990) and a 979 example with no ISBN-10 form.
const DUNE_10 = "0441172717";
const DUNE_13 = "9780441172719";

describe("DATA-1: cleaning and conversion", () => {
  it.each([
    [DUNE_10, DUNE_13],
    [DUNE_13, DUNE_13],
    ["0-441-17271-7", DUNE_13],
    ["978-0-441-17271-9", DUNE_13],
    ["978 0 441 17271 9", DUNE_13],
    ['="0441172717"', DUNE_13], // Goodreads-style wrapper
    ['="9780441172719"', DUNE_13],
    ['"=""0441172717"""'.replaceAll('""', '"'), DUNE_13],
    ["'9780441172719", DUNE_13],
    ["ISBN 0-441-17271-7", DUNE_13],
    ["ISBN-13: 978-0-441-17271-9", DUNE_13],
    ["978–0–441–17271–9", DUNE_13], // en dashes
    [" 9780441172719 ", DUNE_13], // no-break spaces
    ["０４４１１７２７１７", DUNE_13], // full-width digits
  ])("parses %j as %s", (raw, isbn13) => {
    const r = parseIsbn(raw);
    expect(r).toMatchObject({ valid: true, isbn13 });
  });

  it("handles a lowercase x check digit", () => {
    expect(parseIsbn("080442957x")).toMatchObject({
      valid: true,
      isbn10: "080442957X",
      isbn13: "9780804429573",
    });
  });

  it("gives 979 ISBNs no ISBN-10", () => {
    expect(parseIsbn("9791032305690")).toMatchObject({ valid: true, isbn10: null });
  });
});

describe("DATA-1 / DATA-2: invalid values are flagged with a reason and the raw value kept", () => {
  it.each([
    ["", "empty"],
    ['=""', "empty"],
    ["   ", "empty"],
    ["9.78044E+12", "scientific_notation"],
    ["0441172718", "bad_checksum"],
    ["9780441172710", "bad_checksum"],
    ["1234567890123", "bad_prefix"],
    ["044117271", "bad_length"],
    ["97804411727190", "bad_length"],
    ["B00ABC1234", "bad_characters"], // an ASIN, not an ISBN
    ["04411727X7", "bad_characters"], // X is only valid as the last ISBN-10 character
  ])("%j → %s", (raw, problem) => {
    const r = parseIsbn(raw);
    expect(r.valid).toBe(false);
    if (!r.valid) {
      expect(r.raw).toBe(raw);
      expect(r.problem).toBe(problem);
    }
  });
});

describe("DATA-3: several ISBNs in one field", () => {
  it("splits, parses and de-duplicates by ISBN-13", () => {
    const rs = parseIsbnList(`="${DUNE_10}; ${DUNE_13}, 9791032305690 | junk"`);
    expect(rs.filter((r) => r.valid).map((r) => r.valid && r.isbn13)).toEqual([
      DUNE_13,
      "9791032305690",
    ]);
    expect(rs.filter((r) => !r.valid)).toHaveLength(1);
  });
});

describe("DATA-1: properties", () => {
  const digits = (n: number) =>
    fc.array(fc.integer({ min: 0, max: 9 }), { minLength: n, maxLength: n }).map((a) => a.join(""));

  it("every generated ISBN-10 round-trips through ISBN-13", () => {
    fc.assert(
      fc.property(digits(9), (core) => {
        const isbn10 = core + isbn10CheckDigit(core);
        const r = parseIsbn(isbn10);
        expect(r.valid && isbn13To10(r.isbn13)).toBe(isbn10);
        expect(r.valid && r.isbn13).toBe(isbn10To13(isbn10));
      }),
    );
  });

  it("every 978/979 ISBN-13 with a correct check digit is valid; any other check digit is not", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("978", "979"),
        digits(9),
        fc.integer({ min: 0, max: 9 }),
        (prefix, core, d) => {
          const first12 = prefix + core;
          const correct = isbn13CheckDigit(first12);
          expect(parseIsbn(first12 + d).valid).toBe(String(d) === correct);
        },
      ),
    );
  });

  it("a single changed digit is always detected (ISBN-10)", () => {
    fc.assert(
      fc.property(
        digits(9),
        fc.integer({ min: 0, max: 8 }),
        fc.integer({ min: 1, max: 9 }),
        (core, pos, delta) => {
          const isbn10 = core + isbn10CheckDigit(core);
          const changed =
            isbn10.slice(0, pos) + ((Number(isbn10[pos]) + delta) % 10) + isbn10.slice(pos + 1);
          expect(parseIsbn(changed).valid).toBe(false);
        },
      ),
    );
  });

  it("formatting noise never changes the result", () => {
    fc.assert(
      fc.property(digits(9), fc.constantFrom("-", " ", "–", ""), (core, sep) => {
        const isbn10 = core + isbn10CheckDigit(core);
        const noisy = `="${isbn10.split("").join(sep)}"`;
        expect(parseIsbn(noisy)).toMatchObject({ valid: true, isbn13: isbn10To13(isbn10) });
      }),
    );
  });

  it("cleanIsbn is idempotent", () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        expect(cleanIsbn(cleanIsbn(s))).toBe(cleanIsbn(s));
      }),
    );
  });
});
