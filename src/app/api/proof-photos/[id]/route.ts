import { headers } from "next/headers";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

/** Proof photos are visible to signed-in staff only. */
export async function GET(_request: Request, { params }: RouteContext<"/api/proof-photos/[id]">) {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session || session.user.role !== "admin") {
    return new Response("Not found.", { status: 404 });
  }
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Not found.", { status: 404 });
  const photo = await getPrisma().proofPhoto.findUnique({ where: { id } });
  if (!photo) return new Response("Not found.", { status: 404 });
  const body = new ArrayBuffer(photo.data.byteLength);
  new Uint8Array(body).set(photo.data);
  return new Response(body, {
    headers: {
      "Cache-Control": "private, max-age=86400",
      "Content-Type": photo.mimeType,
      "Content-Length": String(photo.data.byteLength),
      "X-Content-Type-Options": "nosniff",
    },
  });
}
