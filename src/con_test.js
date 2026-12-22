import { deepStrictEqual, strictEqual, throws } from "node:assert/strict";
import { parse, stringify } from "./mod.js";

const objectExample = `
  |:: :id: 123 :naam: Bert Bibber :is actief: |true|
    : sleutel met spaties voor en achter : |null|
    :\` sleutel met : \`: \`\`
    :rollen: |: admin gebruiker :|
    :adres: |:: :straat: Stationsstraat 1
            :postcode: 1850
            :gemeente: Grimbergen :opmerking:
            \`\`\`
              de
                tofste
                gemeente
            \`\`\` ::|
    :leeg:
    :met gekke tekens: |: / \\ " ' "hello" , . = ~ % * $ :|
  ::|`;

// console.error(objectExample);

const matrixExample = `
  |||:
    a                       b     true                \`and an extra value in this line\`
    1                       2     |:: :key: value ::|
    \` value with spaces \` more  |true|
    \`\` \`\` \`\`
  :|||
`;

Deno.test("[parse]", async (t) => {
  await t.step("parses the nested object example", () => {
    deepStrictEqual(parse(objectExample), {
      id: 123,
      naam: "Bert Bibber",
      "is actief": true,
      " sleutel met spaties voor en achter ": null,
      " sleutel met : ": "",
      rollen: ["admin", "gebruiker"],
      adres: {
        straat: "Stationsstraat 1",
        postcode: 1850,
        gemeente: "Grimbergen",
        opmerking: "de\n  tofste\n  gemeente",
      },
      leeg: "",
      "met gekke tekens": [
        "/",
        "\\",
        '"',
        "'",
        '"hello"',
        ",",
        ".",
        "=",
        "~",
        "%",
        "*",
        "$",
      ],
    });
  });

  await t.step("parses the 2D-array example as rows and columns", () => {
    deepStrictEqual(parse(matrixExample), [
      ["a", "b", "true", "and an extra value in this line"],
      [1, 2, { key: "value" }],
      [" value with spaces ", "more", true],
      ["", "", ""],
    ]);
  });

  await t.step("parses bare scalar values", () => {
    strictEqual(parse("|true|"), true);
    strictEqual(parse("|false|"), false);
    strictEqual(parse("|null|"), null);
    strictEqual(parse("-12.5e2"), -1250);

    const plainText =
      "plain text with |: and other funny tokens like ``` that you'd associate with CON syntax";
    strictEqual(parse(plainText), plainText);

    // Should this be a comment, or not? I guess it should?
    // Or not, because if we are 'inside the string' (like when inside ```) it should just keep reading
    // strictEqual(parse(plainText + " |# plus a comment"), plainText);
  });

  await t.step("parses empty containers", () => {
    deepStrictEqual(parse("|: :|"), []);
    deepStrictEqual(parse("|:: ::|"), {});
  });

  await t.step("parses tables with nested CON values", () => {
    const table = `|||::
:name: :profile: :tags:
Ada |:: :city: London :active: |true| ::| |: author engineer :|
::|||`;
    const rows = [{
      name: "Ada",
      profile: { city: "London", active: true },
      tags: ["author", "engineer"],
    }];

    deepStrictEqual(parse(table), rows);
    deepStrictEqual(parse(`|:: :records: ${table} ::|`), { records: rows });
  });

  await t.step("rejects table headers without colons", () => {
    const table = `|||::
name profile tags
Ada |:: :city: London :active: |true| ::| |: author engineer :|
::|||`;
    throws(() => parse(table));
  });

  await t.step("parses tables with backtick-quoted headers", () => {
    const table = `|||::
:name: :\`first name\`: :\`city: town\`:
Ada \`Ada Lovelace\` London
::|||`;
    const rows = [{
      name: "Ada",
      "first name": "Ada Lovelace",
      "city: town": "London",
    }];

    deepStrictEqual(parse(table), rows);
  });

  await t.step("parses delimited containers and matrices as object values", () => {
    deepStrictEqual(parse(`|:: :matrix: |||:
 a b
 1 2
:||| ::|`), { matrix: [["a", "b"], [1, 2]] });

    const csvObject = `|csv|::
name,city
Ada,London
::|csv|`;
    deepStrictEqual(parse(`|:: :people: ${csvObject} ::|`), {
      people: [{ name: "Ada", city: "London" }],
    });

    const tsvObject = "|tsv|::\nname\tcity\nAda\tLondon\n::|tsv|";
    deepStrictEqual(parse(`|:: :people: ${tsvObject} ::|`), {
      people: [{ name: "Ada", city: "London" }],
    });

    deepStrictEqual(parse(`|tsv|:
hello "world"	...\tgoodbye
:|tsv|`), [[
      'hello "world"',
      "...",
      "goodbye",
    ]]);
  });

  await t.step("parses csv containers", () => {
    deepStrictEqual(parse(`|csv|:
      "value1","value2","value3"
      "value4","value5","value6"
    :|csv|`), [ ["value1", "value2", "value3"], ["value4", "value5", "value6"] ]);
    deepStrictEqual(parse(`|csv|::
      "col1","col2","col3"
      "value1","value2","value3"
      "value4","value5","value6"
    ::|csv|`), [ { col1: "value1", col2: "value2", col3: "value3" }, { col1: "value4", col2: "value5", col3: "value6" } ]);
    deepStrictEqual(
      parse(`|csv|:
"value, with comma","a ""quoted"" value"
"line one
line two",plain
:|csv|`),
      [
        ["value, with comma", 'a "quoted" value'],
        ["line one\nline two", "plain"],
      ],
    );
  });

  await t.step("parses tsv containers", () => {
    deepStrictEqual(parse(`|tsv|:
      value1\tvalue2\tvalue3
      value4\tvalue5\tvalue6
    :|tsv|`), [ ["value1", "value2", "value3"], ["value4", "value5", "value6"] ]);
    deepStrictEqual(parse(`|tsv|::
      col1\tcol2\tcol3
      value1\tvalue2\tvalue3
      value4\tvalue5\tvalue6
    ::|tsv|`), [ { col1: "value1", col2: "value2", col3: "value3" }, { col1: "value4", col2: "value5", col3: "value6" } ]);
  });

  await t.step("parses JSON containers", () => {
    deepStrictEqual(
      parse(`|json|:
{"name":"Ada","active":true,"scores":[1,null]}
:|json|`),
      { name: "Ada", active: true, scores: [1, null] },
    );
    strictEqual(
      parse('|json|: "contains :|json| marker" :|json|'),
      "contains :|json| marker",
    );
    deepStrictEqual(
      parse('|:: :payload: |json|: {"key": [1, 2]} :|json| ::|'),
      { payload: { key: [1, 2] } },
    );
    throws(() => parse("|json|: {invalid} :|json|"), SyntaxError);
  });

  await t.step("parses JSONL containers as arrays of values", () => {
    deepStrictEqual(parse(`|jsonl|:
{"name":"Ada"}
{"name":"Grace"}
:|jsonl|`), [
      { name: "Ada" },
      { name: "Grace" },
    ]);
    deepStrictEqual(parse(`|jsonl|:
true
42
["text", null]
:|jsonl|`), [true, 42, ["text", null]]);
    deepStrictEqual(parse("|jsonl|:\n \n:|jsonl|"), []);
  });
});

Deno.test(
  "[stringify]",
  async (t) => {
    await t.step(
      "round-trips nested values and special strings",
      () => {
        const value = {
          "plain key ": "two words",
          "key:with:colon": "`backticks` and \\slashes",
          "key: ": "trailing whitespace",
          "": "",
          literalTokens: [
            "|true|",
            "|false|",
            "|null|",
            "|:",
            "::|",
            "01",
            "1e999",
          ],
          controls: "line\nfeed\t\0 and lone surrogate \ud800",
          unicode: "hello 😀",
          negativeZero: -0,
          nested: [{ active: true, score: 12.5 }, null],
        };

        Object.defineProperty(value, "__proto__", {
          value: "ordinary key",
          enumerable: true,
        });

        deepStrictEqual(parse(stringify(value)), value);
        strictEqual(
          stringify({ "key: ": 1 }),
          "|:: :`key: `: 1 ::|",
        );
      },
    );

    await t.step(
      "supports predictable and readable stringify modes",
      () => {
        const value = {
          matrix: [[1, 2, 3], [4, 5, { key: "value" }]],
          note: "first line\n  second line\nthird line",
          ragged: [[1], [2, 3]],
          users: [
            { name: "Ada", email: "ada@example.com", isAdmin: true },
            { name: "Grace", email: "grace@example.com", isAdmin: false },
          ],
        };

        strictEqual(
          stringify(value),
          stringify(value, { mode: "single-line" }),
        );

        const readable = stringify(value, { mode: "readable" });
        strictEqual(readable.includes("|||:\n"), true);
        strictEqual(readable.includes("|||::\n"), true);
        strictEqual(readable.includes("```\n"), true);
        deepStrictEqual(parse(readable), value);
        throws(() => stringify(value, { mode: "pretty" }), RangeError);
      },
    );

    await t.step(
      "handles empty containers",
      () => {
        deepStrictEqual(parse(stringify({})), {});
        deepStrictEqual(parse(stringify([])), []);
      },
    );

    await t.step(
      "matches JSON handling for unsupported values",
      () => {
        strictEqual(stringify(undefined), undefined);
        deepStrictEqual(parse(stringify([undefined, , NaN, Infinity])), [
          null,
          null,
          null,
          null,
        ]);
        deepStrictEqual(
          parse(stringify({ omitted: undefined, nonFinite: NaN })),
          {
            nonFinite: null,
          },
        );
        strictEqual(
          parse(stringify({
            value: 1,
            toJSON() {
              return "custom";
            },
          })),
          "custom",
        );
      },
    );

    await t.step(
      "rejects values CON cannot represent safely",
      () => {
        const circular = {};
        circular.self = circular;

        throws(() => stringify(1n), TypeError);
        throws(() => stringify(circular), TypeError);
      },
    );

    await t.step(
      "reports character savings over JSON.stringify",
      () => {
        const value = [
          "alpha",
          "bravo",
          "charlie",
          "delta",
          "echo",
          "foxtrot",
          "golf",
          "hotel",
          "india",
          "juliet",
        ];
        const con = stringify(value);
        const json = JSON.stringify(value);

        console.debug(
          Math.round(100 - con.length / json.length * 100),
          "% saved",
        );
        strictEqual(parse(con).length, value.length);
      },
    );
  },
);
