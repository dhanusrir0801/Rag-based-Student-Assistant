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