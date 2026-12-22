# Compact Object Notation

Compact Object Notation (CON) is a whitespace-oriented notation for writing
objects, arrays, matrices, and JSON, JSONL, CSV, and TSV containers.

> CON uses whitespace as a natural separator, so data can be written with fewer quotes and no commas.

```
|::
  :name: Kermit The Frog
  :active: |true|
  :roles: |: admin user :|
  :2D array:  |||:
                1      2       3
                a      b       c
                |true| |false| |null|
              :|||
::|
```

> Only | : \` are used, all the other characters can be freely used anywhere

## 🎮 Try it online

Test the CON grammar live in the browser:

[▶ Open playground](https://mrft.github.io/compact-object-notation/)

Write CON on the left and see the parsed JSON on the right. There are two tabs: **Test parser** (CON → JSON) and **Test stringifier** (JS object → CON).

## Intro

The parser is built with
**PeggyJS**. Its grammar is in `src/con.peggy`; `deno task generate` compiles
that grammar into `src/parser.js`. Import the public `parse` and `stringify`
functions from `src/mod.js`:

```js
import { parse, stringify } from "./src/mod.js";

const value = parse("|:: :name: Ada Lovelace :active: |true| ::|");
const source = stringify(value);
```

CON uses pipe-based delimiters instead of square brackets. Square brackets are
ordinary data characters, so bracketed text can be included without being
interpreted as CON structure.


## Syntax

| Sequence                              | Meaning                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------- |
| `\|:` / `:\|`                         | Start and end an array.                                                                   |
| `\|::` / `::\|`                       | Start and end an object.                                                                  |
| `\|csv\|:` / `:\|csv\|`               | Start and end comma-separated rows parsed as arrays of strings.                           |
| `\|csv\|::` / `::\|csv\|`             | Start and end comma-separated rows; the first row supplies object keys.                   |
| `\|tsv\|:` / `:\|tsv\|`               | Start and end tab-separated rows parsed as arrays of strings.                             |
| `\|tsv\|::` / `::\|tsv\|`             | Start and end tab-separated rows; the first row supplies object keys.                     |
| `\|json\|:` / `:\|json\|`             | Start and end one standard JSON value.                                                    |
| `\|jsonl\|:` / `:\|jsonl\|`           | Start and end JSON Lines; each non-empty line becomes an array item.                      |
| `:key:`                               | Delimit a key in an object.                                                               |
| `\|\|:` / `:\|\|`                     | Start and end a 2D array or matrix.                                                       |
| `\|true\|` / `\|false\|` / `\|null\|` | Boolean and null literals.                                                                |
| <code>`</code>                        | Delimit a single-line backtick string.                                                    |
| <code>``</code>                       | Write an empty backtick string.                                                           |
| <code>```</code>                      | Start and end a block string.                                                             |
| `\|#`                                 | Start a comment that runs until the end of the line (currently TODO).                     |
| `\|\|::` / `::\|\|`                   | Start and end a table; the first row supplies object keys.                                |
| <code>\n \r \t \b \f</code>           | Supported backtick-string escape sequences.                                               |
| <code>\uXXXX</code>                   | Escape a Unicode character using exactly four hexadecimal digits.                         |
| <code>\\</code> / <code>\`</code>     | Escape a literal backslash or backtick in a backtick string.                              |
| whitespace                            | Separates array values, object members, matrix cells, and comments from surrounding data. |

### Comments (TODO)

A comment that runs until the end of the line starts with `|#` (the spaces before and after matter!)

```con
hello   |# this document is a friendly string
```

### Scalar Values

Wrap the boolean and null literals in vertical bars:

```con
|true| |false| |null|
```

These parse to the JavaScript values `true`, `false`, and `null`. Unwrapped
words such as `true` are strings. JSON-style numbers are written without bars
and parsed as numbers, including decimal and exponent forms:

```con
|: -12.5 1e3 :|
```

A leading `+`, leading zeroes on an integer, or a decimal point without
following digits do not match the supported number syntax and remain strings.
Numbers outside JavaScript's finite numeric range are rejected.

### Arrays

Arrays start with `|:` and end with `:|`. Values are separated by whitespace:

```con
|: red green blue 10 |false| :|
```

Arrays can contain nested arrays and objects:

```con
|: 1 |: 2 3 :| |:: :enabled: |true| ::| :|
```

Square brackets have no structural meaning to CON and can be used as data:

```con
|: [ payload ] :|
```

This parses to the three strings `[`, `payload`, and `]`. Bare array values are
whitespace-delimited. Use a backtick string for a value that contains spaces.

### Objects

Objects start with `|::` and end with `::|`. Each member has a colon-delimited
key followed by a value. Whitespace separates members; commas are not needed.

```con
|:: :name: Ada Lovelace
    :active: |true|
    :roles: |: admin editor :|
::|
```

This parses to:

```json
{
  "name": "Ada Lovelace",
  "active": true,
  "roles": ["admin", "editor"]
}
```

Unquoted key text is preserved as written between its colons, including spaces.
Wrap a key in backticks when it contains a colon; quoted key contents, including
trailing whitespace, are preserved:

```con
|:: : display name : Ada
    :`locale:en`: English
::|
```

The first key above includes its leading and trailing spaces. A member with no
value is parsed as an empty string. An empty string can also be written
explicitly with an empty backtick string:

```con
|:: :empty: `` ::|
```

Object values can be nested objects, arrays, strings, or bare values. Duplicate
object keys are rejected.

### Backtick Strings

Single backticks delimit a string and preserve spaces, including spaces at the
beginning and end. Use two backticks for an empty string:

```con
|: `text with spaces` `` ` leading and trailing ` :|
```

Supported escapes are:

```text
\\  \`  \n  \r  \t  \b  \f  \uXXXX
```

`\uXXXX` uses exactly four hexadecimal digits.

### Block Strings

Triple backticks start a block string and must be followed by a newline. The
closing triple backticks must be on a later line. The parser normalizes line
endings to LF and removes the common leading spaces or tabs from non-empty
lines.

````con
|:: :note: ```
    first line
      indented line
    ``` ::|
````

The value of `note` is `"first line\n  indented line"`.

### 2D arrays & matrices

2D arrays start with `|||:` and end with `:|||`. Each line is a row, and horizontal
whitespace separates cells. Cells use the same value syntax, so nested objects
and backtick strings stay together as single cells.

```con
|||:
  a                       b     true
  1                       2     |:: :key: value ::|
  ` value with spaces ` more  |true|
  `` `` ``
:|||
```

This parses to:

```json
[
  ["a", "b", "true"],
  [1, 2, { "key": "value" }],
  [" value with spaces ", "more", true],
  ["", "", ""]
]
```

### JSON and JSON Lines

Wrap one standard JSON value in `|json|:` and `:|json|`. JSON objects, arrays,
strings, numbers, booleans, and `null` retain their normal JSON types:

```con
|json|:
{"name":"Ada","active":true,"scores":[1,null]}
:|json|
```

Use `|jsonl|:` and `:|jsonl|` for JSON Lines. Each non-empty line must contain
one complete JSON value, and the result is an array:

```con
|jsonl|:
{"event":"login","user":"Ada"}
{"event":"logout","user":"Grace"}
:|jsonl|
```

Blank lines in a JSONL container are ignored. Both container forms can be used
as values inside CON objects and arrays.

### CSV and TSV Containers

Use `|csv|:` and `:|csv|` for comma-separated rows. By default, each row is an
array of strings:

```con
|csv|:
  "Ada Lovelace","London"
  "Grace Hopper","New York"
:|csv|
```

Add a second colon to use the first row as object keys:

```con
|csv|::
  "name","note"
  "Ada","said ""hello"""
  "Grace","said ""goodbye"""
::|csv|
```

This parses to:

```json
[
  { "name": "Ada", "note": "said \"hello\"" },
  { "name": "Grace", "note": "said \"goodbye\"" }
]
```

Quoted fields can contain commas, line breaks, and escaped double quotes
(written as `""`). TSV uses the same forms with literal tab characters between
fields:

```con
|tsv|:
  name	city
  Ada Lovelace	London
:|tsv|
```

The TSV example parses to:

```json
[["name", "city"], ["Ada Lovelace", "London"]]
```

Use `|tsv|::` and `::|tsv|` to use the first tab-separated row as object keys:

```con
|tsv|::
  name	city
  Ada Lovelace	London
  Grace Hopper	New York
::|tsv|
```

This parses to:

```json
[
  { "name": "Ada Lovelace", "city": "London" },
  { "name": "Grace Hopper", "city": "New York" }
]
```

### Tables

Tables start with `|||::` and end with `::|||`. The first row supplies the
object keys; each following row becomes an object in an array. Cells are
whitespace-separated and use CON value syntax, so nested objects and arrays can
appear directly in a cell. Unlike CSV and TSV, tables do not use quoted,
delimiter-separated fields.

Table keys must be wrapped in colons (`:name:`), just like object keys. This
makes them visually distinct from values and allows keys with spaces or special
characters using backticks (`` :`first name`: ``).

```con
|||::
  :name:  :profile:                                 :tags:
  Ada     |:: :city: London :active: |true| ::|     |: author engineer :|
  Grace   |:: :city: New York :active: |false| ::|  |: compiler pioneer :|
::|||
```

This parses to:

```json
[
  {
    "name": "Ada",
    "profile": { "city": "London", "active": true },
    "tags": ["author", "engineer"]
  },
  {
    "name": "Grace",
    "profile": { "city": "New York", "active": false },
    "tags": ["compiler", "pioneer"]
  }
]
```

## Stringifying

`stringify(value)` writes nested arrays and objects, booleans, null, numbers,
and strings in CON syntax. Unambiguous strings are written without quotes;
strings that could be mistaken for syntax or numbers use escaped backticks. Like
`JSON.stringify`, undefined object properties are omitted, unsupported array
entries and non-finite numbers become `null`, and circular values and BigInts
throw. It returns `undefined` for an unsupported root value.

## Development

Regenerate the PeggyJS parser and run the test suite with Deno:

```sh
deno task generate
deno task test
```

The test task regenerates the parser before running tests.
