import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { parse } from "./mod.js";

const objectExample = `
  [: :id: 123 :naam: Bert Bibber :is actief: true
    : sleutel met spaties voor en achter : null
    :\` sleutel met : \`: \`\`
    :rollen: [ admin gebruiker ]
    :adres: [: :straat: Stationsstraat 1
            :postcode: 1850
            :gemeente: Grimbergen :opmerking: \`\`\`
              de
                tofste
                gemeente
            \`\`\` :]
    :leeg:
    :met gekke tekens: [ / \\ " ' "hello" , . = ~ % * $ ]
  :]`;

// console.error(objectExample);

const matrixExample = `
  [[[
    a                       b     c
    1                       2     [: :key: value :]
    \` value with spaces \` more  true
    \`\` \`\` \`\`
  ]]]
`;

Deno.test("parses the nested object example", () => {
  deepStrictEqual(parse(objectExample), {
    id: 123,
    naam: "Bert Bibber",
    "is actief": true,
    " sleutel met spaties voor en achter ": null,
    " sleutel met :": "",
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

Deno.test("parses the matrix example as rows and columns", () => {
  deepStrictEqual(parse(matrixExample), [
    ["a", "b", "c"],
    [1, 2, { key: "value" }],
    [" value with spaces ", "more", true],
    ["", "", ""],
  ]);
});

Deno.test("parses bare scalar values", () => {
  strictEqual(parse("true"), true);
  strictEqual(parse("false"), false);
  strictEqual(parse("null"), null);
  strictEqual(parse("undefined"), undefined);
  strictEqual(parse("-12.5e2"), -1250);
  strictEqual(parse("plain"), "plain");
});
