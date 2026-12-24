import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { parseTreeCode } from "../code";
import { env, features } from "../config";
import { Problem } from "../problem";
import { readingSchema } from "../schemas";
import { store } from "../store";
import type { Reading } from "../types";

export const sensorSignature = (secret: string, body: string) => createHmac("sha256", secret).update(body).digest("hex");

export async function saveReading(body: string, signature: string | null): Promise<Reading> {
  if (!features().sensors) throw new Problem(503, "Sensor readings are switched off.");
  const expected = Buffer.from(sensorSignature(env().SENSOR_SECRET!, body));
  const given = Buffer.from(signature ?? "");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new Problem(401, "The signature is wrong.");
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Problem(400, "The body is not JSON.");
  }
  const parsed = readingSchema.safeParse(json);
  if (!parsed.success) throw new Problem(400, parsed.error.issues[0].message);
  const { code, at, ...values } = parsed.data;
  // Together with the repeat check below, this stops old messages being replayed.
  if (Math.abs(Date.now() - Date.parse(at)) > 5 * 60_000) throw new Problem(400, "The reading's time is off by more than 5 minutes.");
  const plantingId = parseTreeCode(code);
  if (!plantingId) throw new Problem(400, "Unknown tree code.");
  const reading: Reading = { id: `${plantingId}-${Date.parse(at)}`, plantingId, at: new Date(at).toISOString(), ...values };
  await (await store()).transaction(async (tx) => {
    const planting = await tx.get("plantings", plantingId);
    if (planting?.status !== "approved") throw new Problem(404, "Unknown tree code.");
    if (await tx.get("readings", reading.id)) throw new Problem(409, "This reading was already saved.");
    tx.set("readings", reading);
  });
  return reading;
}
