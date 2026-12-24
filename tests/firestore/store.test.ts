import { expect, it } from "vitest";
import { savePhoto, readPhoto } from "@/lib/services/photos";
import { approvedPlantings, reviewPlanting, submitPlanting } from "@/lib/services/plantings";
import { store } from "@/lib/store";
import { FirestoreStore } from "@/lib/store/firestore";
import { jpeg, person, plantingInput } from "../helpers";

const host = process.env.FIRESTORE_EMULATOR_HOST;
const documents = `http://${host}/v1/projects/demo-rukrekha/databases/(default)/documents`;

it("really uses Firestore", async () => {
  expect(await store()).toBeInstanceOf(FirestoreStore);
});

it("lets only one of two simultaneous reviews through", async () => {
  const [planter, a, b] = [await person(), await person(true), await person(true)];
  const planting = await submitPlanting(planter, await plantingInput(planter));
  const results = await Promise.allSettled([
    reviewPlanting(a, planting.id, { decision: "approve", note: undefined }),
    reviewPlanting(b, planting.id, { decision: "reject", note: "The photo is unclear." }),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
});

it("creates one account when the same email arrives twice at once", async () => {
  const { createAccount } = await import("@/lib/services/accounts");
  const input = { name: "Twin", organisation: undefined, email: `twin-${Date.now()}@example.com`, password: "correct horse battery", intent: "plant" as const };
  const results = await Promise.allSettled([createAccount(input), createAccount(input)]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
});

it("lists approved plantings without a custom index", async () => {
  const [planter, reviewer] = [await person(), await person(true)];
  const planting = await submitPlanting(planter, await plantingInput(planter));
  await reviewPlanting(reviewer, planting.id, { decision: "approve", note: undefined });
  expect((await approvedPlantings()).map((p) => p.id)).toContain(planting.id);
});

it("stores photos in the bucket", async () => {
  const photo = await savePhoto((await person()).id, await jpeg());
  expect((await readPhoto(photo.id))?.length).toBe(photo.bytes);
});

it("refuses anyone who talks to the database or bucket directly", async () => {
  const account = await person();
  expect((await fetch(`${documents}/v2_accounts/${account.id}`)).status).toBe(403);
  expect((await fetch(`${documents}/v2_accounts`)).status).toBe(403);
  const write = await fetch(`${documents}/v2_accounts/${account.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { admin: { booleanValue: true } } }) });
  expect(write.status).toBe(403);
  const photo = await savePhoto(account.id, await jpeg());
  const direct = await fetch(`http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}/v0/b/demo-rukrekha.appspot.com/o/${encodeURIComponent(`v2/photos/${photo.id}.jpg`)}?alt=media`);
  expect(direct.status).toBe(403);
});
