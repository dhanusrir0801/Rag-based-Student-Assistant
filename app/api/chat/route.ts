import { answer, embed } from "@/lib/gemini";
import { getChunks } from "@/lib/mongodb";

export async function POST(req: Request) {
  try {
    const { question, mode, doc } = await req.json();
    if (!question?.trim()) {
      return Response.json({ error: "Question is required" }, { status: 400 });
    }

    const docs = await getChunks()
      .aggregate([
        {
          $vectorSearch: {
            index: "vector_index",
            path: "embedding",
            queryVector: await embed(question),
            numCandidates: 100,
            limit: 5,
            ...(doc ? { filter: { source: doc } } : {}),
          },
        },
        { $project: { _id: 0, text: 1, source: 1, page: 1 } },
      ])
      .toArray();

    const context = docs.map((d) => d.text).join("\n---\n");
    const sources = [...new Set(docs.map((d) => `${d.source} (page ${d.page})`))];
    return Response.json({ answer: await answer(question, context, mode), sources });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}