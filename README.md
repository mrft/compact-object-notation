# Compact Object Notation

Compact Object Notation (CON) is a whitespace-oriented notation for writing
objects, arrays, and scalar values. This repository contains an early, evolving
parser implementation; the syntax below describes what the current parser
supports.

The parser is built with **PeggyJS**. The grammar is in `src/con.peggy`, and
`deno task generate` compiles it into the ES module `src/parser.js`. Import the
public `parse` function from `src/mod.js`:

```js
import { parse } from "./src/mod.js";

const value = parse("[: :name: Ada Lovelace :active: true :]");
```

## Objects

Objects start with `[:` and end with `:]`. Each member has a colon-delimited key
followed by a value. Whitespace separates members; commas are not needed.

```con
[: :name: Ada Lovelace
   :active: true
   :roles: [ admin editor ]
:]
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
[: : display name : Ada
   :`locale:en`: English
:]
```

The first key above includes its leading and trailing spaces. A member with no
value is parsed as an empty string. An empty string can also be written
explicitly:

```con
[: :empty: `` :]
```

Object values can be nested objects, arrays, strings, or bare values. Duplicate
object keys are rejected.

## Arrays

Arrays use square brackets, with values separated by whitespace:

```con
[ red green blue 10 false ]
```

Arrays can contain nested arrays and objects:

```con
[ 1 [ 2 3 ] [: :enabled: true :] ]
```

Bare array values are whitespace-delimited. Use a backtick string for an array
value that contains spaces.

## Scalar Values

The bare tokens `true`, `false`, `null`, and `undefined` map to their JavaScript
values. JSON-style numbers are parsed as numbers, including decimal and exponent
forms:

```con
[ true false null undefined -12.5 1e3 ]
```

Other bare text is parsed as a string. A leading `+`, leading zeroes on an
integer, or a decimal point without following digits do not match the supported
number syntax and remain strings. Numbers outside JavaScript's finite numeric
range are rejected.

## Backtick Strings

Single backticks delimit a string and preserve spaces, including spaces at the
beginning and end. Use two backticks for an empty string:

```con
[ `text with spaces` `` ` leading and trailing ` ]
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
[: :note: ```
    first line
      indented line
    ``` :]
````

The value of `note` is `"first line\n  indented line"`.

## Matrices

Triple square brackets delimit a matrix. Each line is a row, and horizontal
whitespace separates cells. Cells use the same value syntax, so nested objects
and backtick strings stay together as single cells.

```con
[[[
  a                      b     c
  1                      2     [: :key: value :]
  ` value with spaces `  more  true
]]]
```

This parses to:

```json
[
  ["a", "b", "c"],
  [1, 2, { "key": "value" }],
  [" value with spaces ", "more", true]
]
```

## Development

Regenerate the PeggyJS parser and run the test suite with Deno:

```sh
deno task generate
deno task test
```

The test task regenerates the parser before running tests.
