function decode(input: string | Uint8Array): string {
  if (typeof input === "string") return input.replace(/^\uFEFF/, "");
  const encoding =
    input[0] === 255 && input[1] === 254
      ? "utf-16le"
      : input[0] === 254 && input[1] === 255
        ? "utf-16be"
        : "utf-8";
  return new TextDecoder(encoding).decode(input);
}

// Only a quote at the start of a field opens CSV quoting. Goodreads also
// writes literal quotes inside unquoted spreadsheet formulas such as ="…".
export function* records(input: string | Uint8Array) {
  const text = decode(input);
  let line = 1;
  let i = 0;
  while (i < text.length) {
    const start = line;
    const fields: string[] = [];
    let malformed = false;
    while (true) {
      let quoted = text[i] === '"';
      if (quoted) i++;
      let field = "";
      while (i < text.length) {
        const c = text[i];
        if (quoted && c === '"') {
          i++;
          if (text[i] !== '"') {
            quoted = false;
            if (i < text.length && !/[,\r\n]/.test(text[i]!)) malformed = true;
            continue;
          }
        } else if (!quoted && (c === "," || c === "\r" || c === "\n")) break;
        if (c === "\n") line++;
        field += c;
        i++;
      }
      fields.push(field);
      if (quoted) malformed = true;
      if (text[i] !== ",") break;
      i++;
    }
    if (text[i] === "\r") i++;
    if (text[i] === "\n") i++;
    yield { line: start, fields, malformed };
    line++;
  }
}
