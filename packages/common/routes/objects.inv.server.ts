import { getObjectsInv } from "../backend/loaders.server";

/** The loader for `/objects.inv`: the site's Sphinx inventory, from the content server. */
export async function loader(): Promise<Response> {
  const inv = await getObjectsInv();
  if (!inv) return new Response("Inventory not found", { status: 404 });
  return new Response(new Uint8Array(inv));
}
