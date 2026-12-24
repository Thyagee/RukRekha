import "server-only";
import type { z } from "zod";
import { newId, newTreeCode } from "../ids";
import { Problem } from "../problem";
import type { checkInSchema, plantingSchema, reviewSchema } from "../schemas";
import { store } from "../store";
import type { Account, CheckIn, Planting } from "../types";
import { ownPhoto } from "./photos";

const newest = (a: Planting, b: Planting) => b.plantedOn.localeCompare(a.plantedOn) || b.createdAt.localeCompare(a.createdAt);

export const approvedPlantings = async () => (await (await store()).list("plantings", { status: "approved" })).sort(newest);

export const plantingsBy = async (accountId: string) => (await (await store()).list("plantings", { planterId: accountId })).sort(newest);

export const plantingsForPledge = async (pledgeId: string) =>
  (await store()).list("plantings", { pledgeId, status: "approved" });

export const waitingPlantings = async () =>
  (await (await store()).list("plantings", { status: "submitted" })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export async function publicPlanting(code: string): Promise<Planting | null> {
  const p = await (await store()).get("plantings", code);
  return p?.status === "approved" ? p : null;
}

export const checkInsFor = async (plantingId: string) =>
  (await (await store()).list("checkins", { plantingId })).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const readingsFor = async (plantingId: string) =>
  (await (await store()).list("readings", { plantingId })).sort((a, b) => a.at.localeCompare(b.at)).slice(-168);

export async function submitPlanting(account: Account, input: z.output<typeof plantingSchema>): Promise<Planting> {
  const photo = await ownPhoto(account.id, input.photoId);
  return (await store()).transaction(async (tx) => {
    const id = newTreeCode();
    if (await tx.get("plantings", id)) throw new Error("Tree code collision");
    const pledge = input.pledgeId ? await tx.get("pledges", input.pledgeId) : null;
    const programId = pledge?.programId ?? input.programId;
    const program = programId ? await tx.get("programs", programId) : null;
    if (input.pledgeId) {
      if (!pledge || pledge.state !== "confirmed") throw new Problem(400, "That pledge is not open.", "pledgeId");
      const left = pledge.quantity - pledge.matched;
      if (input.quantity > left) throw new Problem(400, `That pledge has ${left} trees left to plant.`, "quantity");
    }
    if (programId && !program) throw new Problem(400, "That programme no longer exists.", "programId");
    const planting: Planting = {
      id,
      planterId: account.id,
      planterName: account.organisation || account.name,
      programId,
      pledgeId: pledge?.id,
      species: input.species,
      quantity: input.quantity,
      district: input.district,
      lat: input.lat,
      lng: input.lng,
      plantedOn: input.plantedOn,
      photoId: photo.id,
      photoHash: photo.sha256,
      note: input.note,
      status: "submitted",
      createdAt: new Date().toISOString(),
      checkInCount: 0,
    };
    tx.set("plantings", planting);
    if (pledge) tx.set("pledges", { ...pledge, matched: pledge.matched + input.quantity });
    return planting;
  });
}

export async function reviewPlanting(reviewer: Account, code: string, input: z.output<typeof reviewSchema>): Promise<Planting> {
  return (await store()).transaction(async (tx) => {
    const planting = await tx.get("plantings", code);
    if (!planting) throw new Problem(404, "This planting no longer exists.");
    if (planting.status !== "submitted") throw new Problem(409, "Someone already reviewed this planting.");
    if (planting.planterId === reviewer.id) throw new Problem(403, "Another reviewer has to check your own planting.");
    const pledge = planting.pledgeId ? await tx.get("pledges", planting.pledgeId) : null;
    const program = planting.programId ? await tx.get("programs", planting.programId) : null;
    const approved = input.decision === "approve";
    const next: Planting = {
      ...planting,
      status: approved ? "approved" : "rejected",
      reviewNote: input.note,
      reviewedAt: new Date().toISOString(),
    };
    tx.set("plantings", next);
    if (approved && program) tx.set("programs", { ...program, planted: program.planted + planting.quantity });
    if (!approved && pledge) tx.set("pledges", { ...pledge, matched: pledge.matched - planting.quantity });
    return next;
  });
}

export async function addCheckIn(account: Account, code: string, input: z.output<typeof checkInSchema>): Promise<CheckIn> {
  if (input.photoId) await ownPhoto(account.id, input.photoId);
  return (await store()).transaction(async (tx) => {
    const planting = await tx.get("plantings", code);
    if (!planting || planting.planterId !== account.id) throw new Problem(404, "You can only check in on your own plantings.");
    if (planting.status !== "approved") throw new Problem(409, "Check-ins open once the planting is approved.");
    const now = new Date().toISOString();
    const checkIn: CheckIn = { id: newId(), plantingId: code, accountId: account.id, on: now.slice(0, 10), createdAt: now, ...input };
    tx.set("checkins", checkIn);
    tx.set("plantings", { ...planting, checkInCount: planting.checkInCount + 1, latestHeightCm: input.heightCm });
    return checkIn;
  });
}
