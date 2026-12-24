"use client";

import { useEffect, useState } from "react";
import { Field, send, SendError } from "./form";

/** Shrinks the photo in the browser, so slow connections send less. */
async function shrink(file: File): Promise<Blob> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new SendError("That file is not a photo this browser can read. Use a JPEG, PNG or WebP.", "photoId");
  }
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new SendError("The photo could not be prepared.", "photoId"))), "image/jpeg", 0.85),
  );
}

export async function uploadPhoto(data: FormData, required: boolean): Promise<string | undefined> {
  const file = data.get("photoId");
  if (!(file instanceof File) || !file.size) {
    if (required) throw new SendError("Add a photo of the planted trees.", "photoId");
    return undefined;
  }
  return (await send<{ id: string }>("/api/photos", await shrink(file))).id;
}

export function PhotoField({ label, hint }: { label: string; hint?: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  return (
    <Field name="photoId" label={label} hint={hint}>
      {(a) => (
        <>
          <input type="file" accept="image/jpeg,image/png,image/webp" {...a} onChange={(e) => setPreview(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : null)} />
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
          {preview && <img className="photo" src={preview} alt="Your chosen photo" style={{ maxWidth: "20rem" }} />}
        </>
      )}
    </Field>
  );
}
