import { auth } from "@/auth";
import { getChunks } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

async function currentUser() {
  const session = await auth();
  return session?.user?.email ?? null;
}

export async function GET() {
  const me = await currentUser();
  if (!me) return Response.json({ documents: [] }, { status: 401 });
  try {
    const documents = await getChunks().distinct("source", { owner: me });
    return Response.json({ documents });
  } catch (e) {
    console.error(e);
    return Response.json({ documents: [] }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const me = await currentUser();
  if (!me) return Response.json({ error: "Please sign in" }, { status: 401 });
  const name = new URL(req.url).searchParams.get("name");
  if (!name) return Response.json({ error: "Name required" }, { status: 400 });
  try {
    await getChunks().deleteMany({ source: name, owner: me });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Delete failed" }, { status: 500 });
  }
}