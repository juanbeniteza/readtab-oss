# Goodreads library export

The first record supplies column names. Case and repeated or surrounding whitespace are ignored. Unknown columns are skipped. Only Book Id is required. Missing optional values default to empty strings, empty lists, null numbers or dates, and false flags. Text retains internal whitespace and quoted line breaks.

| Goodreads column           | GoodreadsRow mapping                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------- |
| Book Id                    | bookId, trimmed string retaining leading zeros                                                     |
| Title                      | title, including series suffix                                                                     |
| Author                     | author                                                                                             |
| Author l-f                 | authorLf, surname first                                                                            |
| Additional Authors         | additionalAuthors, trimmed comma-separated list                                                    |
| ISBN                       | isbn10, isbn10Raw, isbn10Invalid                                                                   |
| ISBN13                     | isbn13, isbn13Raw, isbn13Invalid                                                                   |
| My Rating                  | myRatingRaw and myRating, decimal or integer above zero through five, otherwise null               |
| Publisher                  | publisher                                                                                          |
| Binding                    | binding                                                                                            |
| Number of Pages            | pages, positive integer or null                                                                    |
| Year Published             | yearPublished, integer                                                                             |
| Original Publication Year  | originalPublicationYear, signed integer including BCE                                              |
| Date Read                  | dateRead, YYYY/MM/DD converted to YYYY-MM-DD                                                       |
| Date Added                 | dateAdded, same date conversion                                                                    |
| Bookshelves                | bookshelves, trimmed comma-separated list                                                          |
| Bookshelves with positions | bookshelvesWithPositions, each matching name (#n) becomes an object with name and numeric position |
| Exclusive Shelf            | exclusiveShelf, trimmed, including custom values                                                   |
| My Review                  | myReview                                                                                           |
| Spoiler                    | spoiler, true for true, yes or 1 ignoring case                                                     |
| Private Notes              | privateNotes                                                                                       |
| Read Count                 | readCount, integer including zero regardless of shelf                                              |
| Owned Copies               | ownedCopies, integer including zero                                                                |

Each ISBN column is parsed independently with @readtab/isbn. Raw values retain spreadsheet wrappers. Empty values yield null without an invalid flag. Failed validation yields null with the flag set.

The line field counts physical lines from one, starting with the header. A malformed record, incorrect field count, missing ID or repeated ID produces one rejection in problems. The first accepted occurrence of an ID wins. Each invalid nonempty date produces an invalid_date warning and a null date on an accepted row. Exclude these warnings and any header diagnostic when counting rejected data records.
