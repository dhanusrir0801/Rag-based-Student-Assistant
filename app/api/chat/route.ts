import { auth } from "@/auth";
import { answerStream, embed } from "@/lib/gemini";
import { getChunks } from "@/lib/mongodb";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const session = await auth();
    const me = session?.user?.email;
    if (!me) return Response.json({ error: "Please sign in" }, { status: 401 });

    const { question, mode, doc } = await req.json();
    if (!question?.trim()) {
      return Response.json({ error: "Question is required" }, { status: 400 });
    }

    const filter = doc
      ? { $and: [{ owner: { $eq: me } }, { source: { $eq: doc } }] }
      : { owner: { $eq: me } };

    const docs = await getChunks()
      .aggregate([
        {
          $vectorSearch: {
            index: "vector_index",
            path: "embedding",
            queryVector: await embed(question),
            numCandidates: 50,
            limit: 4,
            filter,
          },
        },
        { $project: { _id: 0, text: 1, source: 1, page: 1 } },
      ])
      .toArray();

    const context = docs.map((d) => d.text).join("\n---\n");
    const sources = [...new Set(docs.map((d) => `${d.source} (page ${d.page})`))];

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const piece of answerStream(question, context, mode)) {
            controller.enqueue(encoder.encode(piece));
          }
        } catch (e) {
          console.error(e);
          controller.enqueue(encoder.encode("\n\nSomething went wrong. Please try again."));
        }
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Sources": encodeURIComponent(JSON.stringify(sources)),
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Something went wrong" }, { status: 500 });
  }
}