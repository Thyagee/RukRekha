import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { backend, env, features } from "../config";
import { newId } from "../ids";
import { Problem } from "../problem";
import { store } from "../store";
import type { Photo } from "../types";

// Vercel refuses request bodies over 4.5 MB, so the browser shrinks photos first.
export const MAX_UPLOAD = 4 * 1024 * 1024;

async function bucket() {
  const [{ getStorage }, { firebaseApp }] = await Promise.all([import("firebase-admin/storage"), import("../store/firebase")]);
  return getStorage(firebaseApp()).bucket();
}

const localPath = (id: string) => join(env().LOCAL_DATA_DIR, "photos", `${id}.jpg`);

/** Re-encodes every upload, which drops hidden data such as the camera's GPS. */
export async function savePhoto(ownerId: string, upload: Buffer): Promise<Photo> {
  if (!features().photos) throw new Problem(503, "Photo storage is not set up on this site yet.");
  if (upload.length > MAX_UPLOAD) throw new Problem(413, "Photos can be up to 4 MB.");
  let jpeg: Buffer;
  try {
    jpeg = await sharp(upload, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    throw new Problem(400, "That file is not a photo we can read. Use a JPEG, PNG or WebP.");
  }
  const photo: Photo = {
    id: newId(),
    ownerId,
    sha256: createHash("sha256").update(jpeg).digest("hex"),
    bytes: jpeg.length,
    createdAt: new Date().toISOString(),
  };
  if (backend() === "local") {
    await mkdir(join(env().LOCAL_DATA_DIR, "photos"), { recursive: true });
    await writeFile(localPath(photo.id), jpeg);
  } else {
    await (await bucket()).file(`v2/photos/${photo.id}.jpg`).save(jpeg, { contentType: "image/jpeg", resumable: false });
  }
  await (await store()).transaction(async (tx) => tx.set("photos", photo));
  return photo;
}

export async function readPhoto(id: string): Promise<Buffer | null> {
  if (!/^[0-9a-f]{32}$/.test(id) || !(await (await store()).get("photos", id))) return null;
  if (backend() === "local") return readFile(localPath(id)).catch(() => null);
  const [data] = await (await bucket()).file(`v2/photos/${id}.jpg`).download();
  return data;
}

export async function deletePhoto(id: string) {
  if (backend() === "local") await rm(localPath(id), { force: true });
  else await (await bucket()).file(`v2/photos/${id}.jpg`).delete({ ignoreNotFound: true });
  await (await store()).transaction(async (tx) => tx.delete("photos", id));
}

export async function ownPhoto(ownerId: string, id: string): Promise<Photo> {
  const photo = await (await store()).get("photos", id);
  if (!photo || photo.ownerId !== ownerId) throw new Problem(400, "Upload the photo again.", "photoId");
  return photo;
}
