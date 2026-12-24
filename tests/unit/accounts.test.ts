import { describe, expect, it, vi } from "vitest";
import { Address, BaseAddress } from "@meshsdk/core-cst";
import { MemoryStore } from "@/lib/store/memory";
import { limit } from "@/lib/limits";
import { plantingSchema, signupSchema } from "@/lib/schemas";
import { checkLogin, deleteAccount, updateAccount } from "@/lib/services/accounts";
import { addCheckIn, plantingsBy, publicPlanting, readingsFor, reviewPlanting, submitPlanting } from "@/lib/services/plantings";
import { readPhoto, savePhoto } from "@/lib/services/photos";
import { saveReading, sensorSignature } from "@/lib/services/sensors";
import { accountForWallet, createChallenge } from "@/lib/services/wallets";
import { store } from "@/lib/store";
import { link, person, plantingInput, walletFrom, words } from "../helpers";

describe("accounts", () => {
  it("signs in with the right password only", async () => {
    const a = await person();
    expect((await checkLogin(a.email, "correct horse battery")).id).toBe(a.id);
    await expect(checkLogin(a.email, "wrong")).rejects.toMatchObject({ status: 401 });
    await expect(checkLogin("nobody@example.com", "wrong")).rejects.toMatchObject({ status: 401 });
  });

  it("never lets sign-up choose the reviewer role", () => {
    const parsed = signupSchema.parse({ name: "A", email: "A@Example.com", password: "0123456789", intent: "plant", admin: true });
    expect(parsed).not.toHaveProperty("admin");
    expect(parsed.email).toBe("a@example.com");
  });

  it("signs other devices out when the password changes", async () => {
    const a = await person();
    const next = await updateAccount(a, { currentPassword: "correct horse battery", newPassword: "another long one" });
    expect(next.sessionVersion).toBe(a.sessionVersion + 1);
    await expect(updateAccount(next, { currentPassword: "nope", newPassword: "another long two" })).rejects.toMatchObject({ field: "currentPassword" });
  });

  it("limits repeated tries", async () => {
    await limit("t", "x", 2, 1);
    await limit("t", "x", 2, 1);
    await expect(limit("t", "x", 2, 1)).rejects.toMatchObject({ status: 429 });
    await limit("t", "y", 2, 1);
  });
});

describe("wallets", () => {
  it("links with a signature and then signs in with it", async () => {
    const wallet = walletFrom(words());
    const a = await link(await person(), wallet);
    const [stake] = await wallet.getRewardAddresses();
    expect(a.wallet).toBe(stake);
    const c = await createChallenge({ purpose: "signin", stake });
    const signed = { challengeId: c.challengeId, ...(await wallet.signData(c.message, stake)) };
    expect((await accountForWallet(signed)).id).toBe(a.id);
    await expect(accountForWallet(signed)).rejects.toMatchObject({ status: 400 }); // works once
  });

  it("reads the hex addresses that browser wallets share", async () => {
    const wallet = walletFrom(words());
    const [stake, address] = [(await wallet.getRewardAddresses())[0], await wallet.getChangeAddress()];
    const hex = (bech32: string) => Address.fromBech32(bech32 as never).toBytes();
    const c = await createChallenge({ purpose: "link", stake: hex(stake), address: hex(address) });
    expect(c.message).toContain(stake);
    expect(c.message).toContain(address);
  });

  it("refuses another wallet's signature", async () => {
    const [mine, theirs] = [walletFrom(words()), walletFrom(words())];
    await link(await person(), theirs);
    const [victim] = await theirs.getRewardAddresses();
    const [own] = await mine.getRewardAddresses();
    const c = await createChallenge({ purpose: "signin", stake: victim });
    await expect(accountForWallet({ challengeId: c.challengeId, ...(await mine.signData(c.message, own)) })).rejects.toMatchObject({ status: 401 });
  });

  it("refuses a receiving address with someone else's staking part", async () => {
    const [a, b] = [walletFrom(words()), walletFrom(words())];
    const [stake] = await a.getRewardAddresses();
    await expect(createChallenge({ purpose: "link", stake, address: await b.getChangeAddress() })).rejects.toMatchObject({ field: "address" });
  });

  it("refuses mainnet wallets", async () => {
    const parts = Address.fromBech32((await walletFrom(words()).getChangeAddress()) as never).asBase()!;
    const main = BaseAddress.fromCredentials(1, parts.getPaymentCredential(), parts.getStakeCredential()).toAddress().toBech32();
    await expect(createChallenge({ purpose: "signin", stake: main })).rejects.toMatchObject({ status: 400 });
  });

  it("keeps one wallet on one account", async () => {
    const wallet = walletFrom(words());
    await link(await person(), wallet);
    await expect(link(await person(), wallet)).rejects.toMatchObject({ status: 409 });
  });
});

describe("plantings", () => {
  it("goes public only after someone else approves it", async () => {
    const [planter, reviewer] = [await person(true), await person(true)];
    const p = await submitPlanting(planter, await plantingInput(planter));
    expect(await publicPlanting(p.id)).toBeNull();
    await expect(reviewPlanting(planter, p.id, { decision: "approve", note: undefined })).rejects.toMatchObject({ status: 403 });
    await expect(addCheckIn(planter, p.id, { heightCm: 50, condition: "thriving", note: undefined })).rejects.toMatchObject({ status: 409 });
    await reviewPlanting(reviewer, p.id, { decision: "approve", note: undefined });
    expect((await publicPlanting(p.id))?.status).toBe("approved");
    await expect(reviewPlanting(reviewer, p.id, { decision: "reject", note: "x" })).rejects.toMatchObject({ status: 409 });
    await addCheckIn(planter, p.id, { heightCm: 50, condition: "thriving", note: undefined });
    await expect(addCheckIn(reviewer, p.id, { heightCm: 50, condition: "thriving", note: undefined })).rejects.toMatchObject({ status: 404 });
    expect(await publicPlanting(p.id)).toMatchObject({ checkInCount: 1, latestHeightCm: 50 });
  });

  it("refuses someone else's photo, and files that are not photos", async () => {
    const [a, b] = [await person(), await person()];
    await expect(submitPlanting(b, await plantingInput(a))).rejects.toMatchObject({ field: "photoId" });
    await expect(savePhoto(a.id, Buffer.from("<svg onload=alert(1)>"))).rejects.toMatchObject({ status: 400 });
  });

  it("checks places and dates", async () => {
    const good = { ...(await plantingInput(await person())), lat: 7.27014, lng: 80.60119 };
    expect(plantingSchema.parse(good)).toMatchObject({ lat: 7.2701, lng: 80.6012 });
    expect(plantingSchema.safeParse({ ...good, lat: 80.6, lng: 7.2 }).success).toBe(false);
    expect(plantingSchema.safeParse({ ...good, plantedOn: "2090-01-01" }).success).toBe(false);
    expect(plantingSchema.safeParse({ ...good, promise: false }).success).toBe(false);
  });

  it("removes the person but keeps approved records when an account is deleted", async () => {
    const [planter, reviewer] = [await person(), await person(true)];
    const kept = await submitPlanting(planter, await plantingInput(planter, { note: "By my house" }));
    const waiting = await submitPlanting(planter, await plantingInput(planter));
    await reviewPlanting(reviewer, kept.id, { decision: "approve", note: undefined });
    await expect(deleteAccount(planter, "wrong")).rejects.toMatchObject({ field: "password" });
    await deleteAccount(planter, "correct horse battery");
    const left = await publicPlanting(kept.id);
    expect(left).toMatchObject({ planterName: "Former member", planterId: null });
    expect(left).not.toHaveProperty("note");
    expect(await (await store()).get("plantings", waiting.id)).toBeNull();
    expect(await plantingsBy(planter.id)).toEqual([]);
    await expect(checkLogin(planter.email, "correct horse battery")).rejects.toMatchObject({ status: 401 });
  });
});

describe("sensor readings", () => {
  it("needs a valid signature, a fresh time and no repeat", async () => {
    const [planter, reviewer] = [await person(), await person(true)];
    const p = await submitPlanting(planter, await plantingInput(planter));
    await reviewPlanting(reviewer, p.id, { decision: "approve", note: undefined });
    const body = (at: Date) => JSON.stringify({ code: p.id, at: at.toISOString(), soilMoisture: 40, airTemperature: 28, humidity: 70, simulated: true });
    const sign = (b: string) => sensorSignature(process.env.SENSOR_SECRET!, b);
    const now = body(new Date());
    await expect(saveReading(now, "00")).rejects.toMatchObject({ status: 401 });
    const old = body(new Date(Date.now() - 3600_000));
    await expect(saveReading(old, sign(old))).rejects.toMatchObject({ status: 400 });
    expect(await saveReading(now, sign(now))).toMatchObject({ simulated: true, soilMoisture: 40 });
    await expect(saveReading(now, sign(now))).rejects.toMatchObject({ status: 409 });
  });
});

it("deletes photos that never became part of a public record", async () => {
  const [a, reviewer] = [await person(), await person(true)];
  const [kept, dropped] = [await plantingInput(a), await plantingInput(a)];
  const planting = await submitPlanting(a, kept);
  await submitPlanting(a, dropped);
  await reviewPlanting(reviewer, planting.id, { decision: "approve", note: undefined });
  await deleteAccount(a, "correct horse battery");
  expect(await readPhoto(kept.photoId)).not.toBeNull();
  expect(await readPhoto(dropped.photoId)).toBeNull();
});

it("keeps the latest two days of readings, however many arrive", async () => {
  const [a, reviewer] = [await person(), await person(true)];
  const planting = await submitPlanting(a, await plantingInput(a));
  await reviewPlanting(reviewer, planting.id, { decision: "approve", note: undefined });
  const start = Date.now();
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    for (let i = 0; i < 300; i++) {
      vi.setSystemTime(start + i * 600_000);
      const body = JSON.stringify({ code: planting.id, at: new Date().toISOString(), soilMoisture: i % 100, airTemperature: 28, humidity: 70, simulated: true });
      await saveReading(body, sensorSignature(process.env.SENSOR_SECRET!, body));
    }
  } finally {
    vi.useRealTimers();
  }
  const seen = await readingsFor(planting.id);
  expect(seen).toHaveLength(288);
  expect(seen.at(-1)!.at).toBe(new Date(start + 299 * 600_000).toISOString());
});

it("runs transactions one after another and drops failed ones", async () => {
  const db = new MemoryStore();
  await db.transaction(async (tx) => tx.set("limits", { id: "a", count: 0, expiresAt: "" }));
  await Promise.all(
    Array.from({ length: 20 }, () =>
      db.transaction(async (tx) => {
        const doc = (await tx.get("limits", "a"))!;
        await new Promise((r) => setTimeout(r, 1));
        tx.set("limits", { ...doc, count: doc.count + 1 });
      }),
    ),
  );
  expect((await db.get("limits", "a"))?.count).toBe(20);
  await expect(db.transaction(async (tx) => { tx.delete("limits", "a"); throw new Error("stop"); })).rejects.toThrow("stop");
  expect(await db.get("limits", "a")).not.toBeNull();
});
