import { auth } from "@/auth";
import { generateQuiz } from "@/lib/gemini";
import { getChunks } from "@/lib/mongodb";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const session = await auth();
    const me = session?.user?.email;
    if (!me) return Response.json({ error: "Please sign in" }, { status: 401 });

    const { doc } = await req.json();
    if (!doc) return Response.json({ error: "Select a document" }, { status: 400 });

    const chunks = await getChunks()
      .aggregate([
        { $match: { source: doc, owner: me } },
        { $sample: { size: 12 } },
        { $project: { _id: 0, text: 1 } },
      ])
      .toArray();
    if (!chunks.length) return Response.json({ error: "Document not found" }, { status: 404 });

    const questions = await generateQuiz(chunks.map((c) => c.text).join("\n---\n"));
    return Response.json({ questions });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not create quiz. Try again." }, { status: 500 });
  }
}