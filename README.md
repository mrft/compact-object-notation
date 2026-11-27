# Compact Object Notation

Compact Object Notation (CON) is a whitespace-oriented notation for writing
objects, arrays, matrices, and scalar values. The parser is built with
**PeggyJS**. Its grammar is in `src/con.peggy`; `deno task generate` compiles
that grammar into `src/parser.js`. Import the public `parse` function from
`src/mod.js`:

```js
import { parse } from "./src/mod.js";

const value = parse("|:: :name: Ada Lovelace :active: |true| ::|");
```

CON uses pipe-based delimiters instead of square brackets. Square brackets are
ordinary data characters, so bracketed text can be included without being
interpreted as CON structure.

## Objects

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
Wrap a key in backticks when it contains a colon:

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

## Arrays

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

## Scalar Values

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

## Backtick Strings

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

## Block Strings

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

## Matrices

Matrices start with `||:` and end with `:||`. Each line is a row, and horizontal
whitespace separates cells. Cells use the same value syntax, so nested objects
and backtick strings stay together as single cells.

```con
||:
  a                       b     true
  1                       2     |:: :key: value ::|
  ` value with spaces ` more  |true|
  `` `` ``
:||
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

## Tables (TODO)

The planned table form uses `||::` to start a table and `::||` to end it. The
first row supplies the object keys; each following row becomes an object in an
array. Table parsing is not implemented yet.

```con
||::
  name age active
  Ada 36 |true|
  Grace 85 |false|
::||
```

The planned result is:

```json
[
  { "name": "Ada", "age": 36, "active": true },
  { "name": "Grace", "age": 85, "active": false }
]
```

## Development

Regenerate the PeggyJS parser and run the test suite with Deno:

```sh
deno task generate
deno task test
```

The test task regenerates the parser before running tests.
