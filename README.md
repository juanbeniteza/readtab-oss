# readtab-oss

Open-source (MIT) pieces of [readtab](https://readtab.app), a reading tracker built so your reading
history is data you own and that AI agents can use.

| Package              | What it will do                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `@readtab/isbn`      | ISBN parsing, cleaning and ISBN-10 → ISBN-13 conversion                                                                                                            |
| `@readtab/importers` | Goodreads, StoryGraph and readtab export parsers; title and author normalization                                                                                   |
| `@readtab/mcp`       | An MCP server over your reading history: local-file mode (reads a CSV export on your machine, no account, no network calls) and remote mode (your readtab account) |

**Status: early skeleton, nothing usable yet.** Install instructions for MCP clients, a demo and a
privacy statement arrive with the first release.

## Develop

Node 26 and pnpm 12: `pnpm install && pnpm check`.

Fixtures in this repo are synthetic. They match the column layout of real exports but contain no
real reading history.
