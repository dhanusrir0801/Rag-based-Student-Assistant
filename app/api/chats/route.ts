import { getChats } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

export async function GET(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const sessionId = params.get("sessionId");
    const id = params.get("id");
    if (!sessionId) return bad("sessionId required");

    if (id) {
      const chat = await getChats().findOne({ _id: id, sessionId });
      return Response.json({ chat });
    }

    const list = await getChats()
      .find({ sessionId })
      .project({ title: 1, updatedAt: 1 })
      .sort({ updatedAt: -1 })
      .limit(30)
      .toArray();
    return Response.json({
      chats: list.map((c) => ({ id: c._id, title: c.title })),
    });
  } catch (e) {
    console.error(e);
    return bad("Could not load chats", 500);
  }
}

export async function POST(req: Request) {
  try {
    const { id, sessionId, title, messages } = await req.json();
    if (!id || !sessionId || !Array.isArray(messages)) return bad("Invalid data");

    await getChats().updateOne(
      { _id: id, sessionId },
      { $set: { title: String(title).slice(0, 60), messages, updatedAt: new Date() } },
      { upsert: true }
    );
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("Could not save chat", 500);
  }
}

export async function DELETE(req: Request) {
  try {
    const params = new URL(req.url).searchParams;
    const id = params.get("id");
    const sessionId = params.get("sessionId");
    if (!id || !sessionId) return bad("id and sessionId required");
    await getChats().deleteOne({ _id: id, sessionId });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("Could not delete chat", 500);
  }
}