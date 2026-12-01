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

    const plainText = "plain text with |: and other funny tokens like ``` that you'd associate with CON syntax";
    strictEqual(parse(plainText), plainText);

    // Should this be a comment, or not? I guess it should?
    // Or not, because if we are 'inside the string' (like when inside ```) it should just keep reading
    // strictEqual(parse(plainText + " |# plus a comment"), plainText);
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

        console.debug(Math.round(100 - con.length / json.length * 100), "% saved");
        strictEqual(parse(con).length, value.length);
      },
    );
  },
);
