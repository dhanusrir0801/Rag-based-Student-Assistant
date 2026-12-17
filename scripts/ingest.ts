import { readdir, readFile } from "fs/promises";
import { extractText, getDocumentProxy } from "unpdf";
import { embed } from "../lib/gemini";
import { getChunks, getClient } from "../lib/mongodb";

async function main() {
  const chunks = getChunks();
  const files = (await readdir("data")).filter((f) => f.toLowerCase().endsWith(".pdf"));

  for (const file of files) {
    const pdf = await getDocumentProxy(new Uint8Array(await readFile(`data/${file}`)));
    const { text: pages } = await extractText(pdf, { mergePages: false });
    await chunks.deleteMany({ source: file });

    for (let p = 0; p < pages.length; p++) {
      for (let i = 0; i < pages[p].length; i += 700) {
        const text = pages[p].slice(i, i + 800).trim();
        if (!text) continue;
        await chunks.insertOne({ text, source: file, page: p + 1, embedding: await embed(text) });
        await new Promise((r) => setTimeout(r, 700));
      }
    }
    console.log(`Done: ${file}`);
  }
  await getClient().close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});