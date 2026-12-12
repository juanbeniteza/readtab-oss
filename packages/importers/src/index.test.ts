import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseGoodreadsCsv as parse } from "./index.js";

const basic = readFileSync(new URL("../fixtures/goodreads-basic.csv", import.meta.url), "utf8");
it("maps the full export and preserves raw spreadsheet fields", () => {
  const { rows, problems } = parse(basic);
  expect(problems).toEqual([]);
  expect(rows).toHaveLength(40);
  expect(rows[0]).toEqual({
    line: 2,
    bookId: "90001",
    title: 'Échos "bleus", again (Mistwheel, #3)',
    author: "Néva  Quillfin",
    authorLf: "Quillfin, Néva",
    additionalAuthors: ["Ylo Fernwax", "Zéa Mistloom"],
    isbn10: "0123450004",
    isbn10Raw: '="0123450004"',
    isbn10Invalid: false,
    isbn13: "9780123450005",
    isbn13Raw: '="9780123450005"',
    isbn13Invalid: false,
    myRating: 3.75,
    myRatingRaw: "3.75",
    publisher: "Skyreed Press",
    binding: "Paperback",
    pages: null,
    yearPublished: 2023,
    originalPublicationYear: -320,
    dateRead: "2024-03-09",
    dateAdded: "2024-01-01",
    bookshelves: ["read-in-2024", "physical-shelf"],
    bookshelvesWithPositions: [
      { name: "read-in-2024", position: 12 },
      { name: "physical-shelf", position: 3 },
    ],
    exclusiveShelf: "read",
    myReview: 'A "bright", curious ending.',
    spoiler: true,
    privateNotes: "Reread soon",
    readCount: 0,
    ownedCopies: 0,
  });
  expect(rows[1]).toMatchObject({
    isbn10: null,
    isbn13: null,
    isbn10Raw: '=""',
    pages: 10,
    spoiler: false,
  });
  expect(rows.every((r) => !r.isbn10Invalid && !r.isbn13Invalid)).toBe(true);
  expect(rows.some((r) => r.isbn10?.endsWith("X"))).toBe(true);
  expect(rows.slice(0, 6).map((r) => r.myRating)).toEqual([3.75, null, 4, 5, 4.75, 4]);
  expect(rows[3]?.exclusiveShelf).toBe("did-not-finish");
});

it("accounts for every record and keeps date warnings on accepted rows", () => {
  const { rows, problems } = parse(
    readFileSync(new URL("../fixtures/goodreads-edge.csv", import.meta.url)),
  );
  expect(rows.map((r) => r.line)).toEqual([2, 5, 8]);
  expect(rows[0]).toMatchObject({
    myReview: 'First line,\r\nthen "dawn".',
    dateRead: "2024-02-29",
    bookshelves: [],
    pages: null,
  });
  expect(rows[1]).toMatchObject({ dateRead: null, dateAdded: null });
  expect(problems).toEqual([
    { line: 4, code: "duplicate_book_id", bookId: "1" },
    { line: 5, code: "invalid_date", column: "Date Read", raw: "2023/02/29" },
    { line: 5, code: "invalid_date", column: "Date Added", raw: "2024/13/01" },
    { line: 6, code: "field_count", expected: 5, actual: 2 },
    { line: 7, code: "field_count", expected: 5, actual: 6 },
  ]);
});

it("recognizes BOMs, reordered headers and invalid ISBNs", () => {
  const input =
    "\uFEFFExtra, Book   ID ,ISBN13,ISBN,tItLe,Bookshelves with positions\nx,001,bad,0123450005,Élan,unknown";
  const bytes = Buffer.from(input, "utf16le");
  for (const data of [input, Buffer.from(input), bytes, Buffer.from(bytes).swap16()]) {
    expect(parse(data).rows[0]).toMatchObject({
      bookId: "001",
      title: "Élan",
      isbn10: null,
      isbn10Invalid: true,
      isbn13: null,
      isbn13Invalid: true,
      isbn13Raw: "bad",
      bookshelvesWithPositions: [],
    });
  }
});
it("reports missing IDs and broken quotes", () => {
  expect(parse("")).toEqual({ rows: [], problems: [] });
  expect(parse('Book Id,Title\n,Lost\n2,"bad"x\n3,"unfinished').problems).toEqual([
    { line: 2, code: "missing_book_id" },
    { line: 3, code: "malformed_csv" },
    { line: 4, code: "malformed_csv" },
  ]);
  expect(parse('"Book Id').problems).toEqual([{ line: 1, code: "malformed_csv" }]);
});
it("parses 10,000 complete records in under five seconds", () => {
  const [header, ...samples] = basic.trimEnd().split("\n");
  const input = [
    header,
    ...Array.from({ length: 10000 }, (_, i) =>
      samples[i % samples.length]!.replace(/^\d+/, String(i)),
    ),
  ].join("\n");
  const start = performance.now();
  const result = parse(input);
  expect(performance.now() - start).toBeLessThan(5000);
  expect(result.problems).toEqual([]);
  expect(result.rows).toHaveLength(10000);
}, 10000);
