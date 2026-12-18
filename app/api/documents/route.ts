import { getChunks } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ documents: await getChunks().distinct("source") });
  } catch (e) {
    console.error(e);
    return Response.json({ documents: [] }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const name = new URL(req.url).searchParams.get("name");
  if (!name) return Response.json({ error: "Name required" }, { status: 400 });
  try {
    await getChunks().deleteMany({ source: name });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Delete failed" }, { status: 500 });
  }
}