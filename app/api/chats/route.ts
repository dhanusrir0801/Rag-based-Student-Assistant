import { auth } from "@/auth";
import { getChats } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

const bad = (error: string, status = 400) => Response.json({ error }, { status });

async function currentUser() {
  const session = await auth();
  return session?.user?.email ?? null;
}

export async function GET(req: Request) {
  try {
    const me = await currentUser();
    if (!me) return bad("Please sign in", 401);
    const id = new URL(req.url).searchParams.get("id");

    if (id) {
      const chat = await getChats().findOne({ _id: id, sessionId: me });
      return Response.json({ chat });
    }

    const list = await getChats()
      .find({ sessionId: me })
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
    const me = await currentUser();
    if (!me) return bad("Please sign in", 401);
    const { id, title, messages } = await req.json();
    if (!id || !Array.isArray(messages)) return bad("Invalid data");

    await getChats().updateOne(
      { _id: id, sessionId: me },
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
    const me = await currentUser();
    if (!me) return bad("Please sign in", 401);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return bad("id required");
    await getChats().deleteOne({ _id: id, sessionId: me });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad("Could not delete chat", 500);
  }
}