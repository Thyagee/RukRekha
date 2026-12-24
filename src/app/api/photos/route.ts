import { route } from "@/lib/api";
import { limit } from "@/lib/limits";
import { Problem } from "@/lib/problem";
import { MAX_UPLOAD, savePhoto } from "@/lib/services/photos";

export const POST = route({ access: "account" }, async ({ req, account }) => {
  await limit("photo", account.id, 60, 60);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD) throw new Problem(413, "Photos can be up to 4 MB.");
  const { id } = await savePhoto(account.id, Buffer.from(await req.arrayBuffer()));
  return { id };
});
