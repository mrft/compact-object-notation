const sources = ["parser.js", "mod.js"];

for (const source of sources) {
  const content = await Deno.readTextFile(`src/${source}`);
  await Deno.writeTextFile(`docs/${source}`, content);
  console.log(`Copied src/${source} → docs/${source}`);
}
