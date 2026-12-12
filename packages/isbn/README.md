# @readtab/isbn

Clean, validate and convert ISBNs from messy sources such as spreadsheet and CSV exports.

```ts
import { parseIsbn, parseIsbnList } from "@readtab/isbn";

parseIsbn('="0441172717"');
// { valid: true, raw: '="0441172717"', isbn13: "9780441172719", isbn10: "0441172717", source: "isbn10" }

parseIsbn("9.78044E+12");
// { valid: false, raw: "9.78044E+12", problem: "scientific_notation", cleaned: "9.78044E+12" }
```

- ISBN-13 is the canonical form; valid ISBN-10s are converted.
- Strips spreadsheet wrappers (`="…"`, leading `'`), `ISBN`/`ISBN-13:` labels, hyphens, Unicode dashes,
  and normal or no-break spaces. Full-width digits are normalized.
- Check digits are validated. Invalid values are **never repaired**: you get the raw value back with
  a `problem` (`empty`, `scientific_notation`, `bad_characters`, `bad_length`, `bad_checksum`,
  `bad_prefix`) so you can keep it as text and not match on it.
- `parseIsbnList` splits fields holding several ISBNs (`;`, `,`, `|`, `/`, newline) and de-duplicates.

MIT licensed.
