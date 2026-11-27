import peggy from "peggy";

const grammarUrl = new URL("./con.peggy", import.meta.url);
const parserUrl = new URL("./parser.js", import.meta.url);
const grammar = await Deno.readTextFile(grammarUrl);
const parser = peggy.generate(grammar, { format: "es", output: "source" })
  .toString();

await Deno.writeTextFile(parserUrl, parser);
