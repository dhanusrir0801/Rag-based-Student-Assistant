import { extractText, getDocumentProxy } from "unpdf";
import { auth } from "@/auth";
import { embed } from "@/lib/gemini";
import { getChunks } from "@/lib/mongodb";

export const maxDuration = 60;

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(req: Request) {
  try {
    const session = await auth();
    const me = session?.user?.email;
    if (!me) return fail("Please sign in", 401);

    const file = (await req.formData()).get("file") as File | null;
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return fail("Choose a PDF file");
    if (file.size === 0) return fail("This file is empty");
    if (file.size > 4 * 1024 * 1024) return fail("File must be under 4 MB");

    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text: pages } = await extractText(pdf, { mergePages: false });

    const parts: { text: string; page: number }[] = [];
    pages.forEach((content, p) => {
      for (let i = 0; i < content.length; i += 1300) {
        const text = content.slice(i, i + 1500).trim();
        if (text) parts.push({ text, page: p + 1 });
      }
    });

    if (!parts.length) return fail("No text found. Scanned PDFs are not supported");
    if (parts.length > 90) return fail("Document is too long. Upload one unit at a time");

    const docs = [];
    for (let i = 0; i < parts.length; i += 5) {
      const batch = parts.slice(i, i + 5).map(async (c) => ({
        ...c,
        source: file.name,
        owner: me,
        embedding: await embed(c.text),
      }));
      docs.push(...(await Promise.all(batch)));
    }

    await getChunks().deleteMany({ source: file.name, owner: me });
    await getChunks().insertMany(docs);
    return Response.json({ name: file.name, chunks: docs.length });
  } catch (e) {
    console.error(e);
    return fail("Upload failed. Wait a minute and try again", 500);
  }
}