import { parseIsbn } from "@readtab/isbn";
import { records } from "./csv.js";

export interface GoodreadsRow {
  line: number;
  bookId: string;
  title: string;
  author: string;
  authorLf: string;
  additionalAuthors: string[];
  isbn10: string | null;
  isbn10Raw: string;
  isbn10Invalid: boolean;
  isbn13: string | null;
  isbn13Raw: string;
  isbn13Invalid: boolean;
  myRating: number | null;
  myRatingRaw: string;
  publisher: string;
  binding: string;
  pages: number | null;
  yearPublished: number | null;
  originalPublicationYear: number | null;
  dateRead: string | null;
  dateAdded: string | null;
  bookshelves: string[];
  bookshelvesWithPositions: { name: string; position: number }[];
  exclusiveShelf: string;
  myReview: string;
  spoiler: boolean;
  privateNotes: string;
  readCount: number | null;
  ownedCopies: number | null;
}

export type RowProblem =
  | { line: number; code: "field_count"; expected: number; actual: number }
  | { line: number; code: "missing_book_id" | "malformed_csv" }
  | { line: number; code: "duplicate_book_id"; bookId: string }
  | { line: number; code: "invalid_date"; column: "Date Read" | "Date Added"; raw: string };

function header(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}
function list(value: string) {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
function integer(value: string) {
  const n = Number(value);
  return /^-?\d+$/.test(value.trim()) && Number.isSafeInteger(n) ? n : null;
}

export function parseGoodreadsCsv(input: string | Uint8Array): {
  rows: GoodreadsRow[];
  problems: RowProblem[];
} {
  const rows: GoodreadsRow[] = [];
  const problems: RowProblem[] = [];
  const seen = new Set<string>();
  const csv = records(input);
  const first = csv.next();
  if (first.done) return { rows, problems };
  const names = first.value.fields;
  const columns = new Map(names.map((name, index) => [header(name), index]));
  if (first.value.malformed) problems.push({ line: 1, code: "malformed_csv" });
  for (const { line, fields, malformed } of csv) {
    if (malformed) {
      problems.push({ line, code: "malformed_csv" });
      continue;
    }
    if (fields.length !== names.length) {
      problems.push({ line, code: "field_count", expected: names.length, actual: fields.length });
      continue;
    }
    const get = (name: string) => fields[columns.get(name) ?? -1] ?? "";
    const bookId = get("book id").trim();
    if (!bookId) {
      problems.push({ line, code: "missing_book_id" });
      continue;
    }
    if (seen.has(bookId)) {
      problems.push({ line, code: "duplicate_book_id", bookId });
      continue;
    }
    seen.add(bookId);
    function date(column: "Date Read" | "Date Added") {
      const raw = get(column.toLowerCase());
      if (!raw.trim()) return null;
      const iso = raw.trim().replaceAll("/", "-");
      if (
        /^\d{4}\/\d{2}\/\d{2}$/.test(raw.trim()) &&
        !Number.isNaN(Date.parse(iso)) &&
        new Date(iso).toISOString().startsWith(iso)
      )
        return iso;
      problems.push({ line, code: "invalid_date", column, raw });
      return null;
    }
    const ten = parseIsbn(get("isbn"));
    const thirteen = parseIsbn(get("isbn13"));
    const myRatingRaw = get("my rating");
    const rating = Number(myRatingRaw);
    const pages = integer(get("number of pages"));
    rows.push({
      line,
      bookId,
      title: get("title"),
      author: get("author"),
      authorLf: get("author l-f"),
      additionalAuthors: list(get("additional authors")),
      isbn10: ten.valid ? ten.isbn10 : null,
      isbn10Raw: ten.raw,
      isbn10Invalid: !ten.valid && ten.problem !== "empty",
      isbn13: thirteen.valid ? thirteen.isbn13 : null,
      isbn13Raw: thirteen.raw,
      isbn13Invalid: !thirteen.valid && thirteen.problem !== "empty",
      myRatingRaw,
      myRating:
        /^\d+(\.\d+)?$/.test(myRatingRaw.trim()) && rating > 0 && rating <= 5 ? rating : null,
      publisher: get("publisher"),
      binding: get("binding"),
      pages: pages !== null && pages > 0 ? pages : null,
      yearPublished: integer(get("year published")),
      originalPublicationYear: integer(get("original publication year")),
      dateRead: date("Date Read"),
      dateAdded: date("Date Added"),
      bookshelves: list(get("bookshelves")),
      bookshelvesWithPositions: list(get("bookshelves with positions")).flatMap((item) => {
        const match = /^(.+?)\s+\(#(\d+)\)$/.exec(item);
        return match ? [{ name: match[1]!, position: Number(match[2]) }] : [];
      }),
      exclusiveShelf: get("exclusive shelf").trim(),
      myReview: get("my review"),
      spoiler: /^(true|yes|1)$/i.test(get("spoiler").trim()),
      privateNotes: get("private notes"),
      readCount: integer(get("read count")),
      ownedCopies: integer(get("owned copies")),
    });
  }
  return { rows, problems };
}
