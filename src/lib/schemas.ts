import { z } from "zod";
import { BOUNDS, DISTRICTS } from "./districts";
import { SPECIES_IDS } from "./species";

const line = (label: string, max: number) =>
  z.string({ error: `${label} is needed.` }).trim().min(1, `${label} is needed.`).max(max, `${label} is limited to ${max} characters.`);
const note = z.string().trim().max(500, "Notes are limited to 500 characters.").optional().transform((v) => v || undefined);
const email = z.string({ error: "Enter your email." }).trim().toLowerCase().max(200).pipe(z.email("Enter a full email address, like name@example.com."));
const password = z
  .string({ error: "Enter a password." })
  .min(10, "Use at least 10 characters for the password.")
  .max(200, "Passwords are limited to 200 characters.");
const day = z.iso.date("Choose a date.").refine((d) => Date.parse(d) <= Date.now() + 14 * 3600_000, "The date cannot be in the future.");
const lat = z.number({ error: "Set the place on the map." }).min(BOUNDS.minLat, "That place is outside Sri Lanka.").max(BOUNDS.maxLat, "That place is outside Sri Lanka.");
const lng = z.number({ error: "Set the place on the map." }).min(BOUNDS.minLng, "That place is outside Sri Lanka.").max(BOUNDS.maxLng, "That place is outside Sri Lanka.");
const hexId = z.string().regex(/^[0-9a-f]{32}$/, "Upload the photo again.");
/** About 11 metres: enough to find the trees, and the precision that is certified. */
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

export const signupSchema = z.object({
  name: line("Your name", 80),
  organisation: z.string().trim().max(120).optional().transform((v) => v || undefined),
  email,
  password,
  intent: z.enum(["plant", "pledge"], "Choose what you want to do first."),
  recaptcha: z.string().max(4000).optional(),
});

export const loginSchema = z.object({ email, password: z.string({ error: "Enter your password." }).min(1, "Enter your password.").max(200) });

export const accountSchema = z
  .object({
    name: line("Your name", 80).optional(),
    organisation: z.string().trim().max(120).optional(),
    currentPassword: z.string().max(200).optional(),
    newPassword: password.optional(),
  })
  .refine((v) => !v.newPassword || v.currentPassword, { message: "Enter your current password.", path: ["currentPassword"] });

export const deleteAccountSchema = z.object({ password: z.string().min(1, "Enter your password.").max(200) });

export const challengeSchema = z.object({
  purpose: z.enum(["signin", "link"]),
  stake: z.string().max(200),
  address: z.string().max(300).optional(),
});

export const signedSchema = z.object({
  challengeId: hexId,
  signature: z.string().max(4000),
  key: z.string().max(4000),
});

export const plantingSchema = z.object({
  species: z.enum(SPECIES_IDS, "Choose a species."),
  quantity: z.number({ error: "Enter how many trees." }).int("Enter a whole number.").min(1, "Enter at least 1 tree.").max(1000, "Log at most 1,000 trees at a time."),
  district: z.enum(DISTRICTS, "Choose a district."),
  lat: lat.transform(round4),
  lng: lng.transform(round4),
  plantedOn: day,
  photoId: hexId,
  pledgeId: z.string().regex(/^[0-9a-f]{32}$/).optional(),
  programId: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
  note,
  promise: z.literal(true, "Confirm that the details are true and that you will look after the trees."),
});

export const checkInSchema = z.object({
  heightCm: z.number({ error: "Enter the height." }).int("Use whole centimetres.").min(1, "Enter the height.").max(6000, "That height looks wrong."),
  condition: z.enum(["thriving", "struggling", "lost"], "Choose how the trees are doing."),
  photoId: hexId.optional(),
  note,
});

export const reviewSchema = z
  .object({ decision: z.enum(["approve", "reject"]), note })
  .refine((v) => v.decision === "approve" || v.note, { message: "Tell the planter what to fix.", path: ["note"] });

export const programSchema = z.object({
  name: line("A name", 80),
  summary: line("A summary", 400),
  district: z.enum(DISTRICTS, "Choose a district."),
  lat: lat.transform(round4),
  lng: lng.transform(round4),
  species: z.array(z.enum(SPECIES_IDS)).min(1, "Choose at least one species."),
  goal: z.number().int().min(1, "Set a goal.").max(1_000_000),
  adaPerTree: z.number().int("Use whole ADA.").min(2, "Ask for at least 2 test ADA.").max(100),
});

export const programPatchSchema = z.object({ open: z.boolean() });

export const pledgeSchema = z.object({
  programId: z.string().regex(/^[a-z0-9-]{1,60}$/),
  quantity: z.number({ error: "Enter how many trees." }).int("Enter a whole number.").min(1, "Pledge at least 1 tree.").max(100, "Pledge at most 100 trees at a time."),
  changeAddress: z.string().max(300),
  utxos: z.array(z.string().max(20_000)).max(200),
});

export const witnessSchema = z.object({ witness: z.string().regex(/^[0-9a-f]+$/i).max(20_000) });

export const readingSchema = z.object({
  code: z.string().max(20),
  at: z.iso.datetime(),
  soilMoisture: z.number().min(0).max(100),
  airTemperature: z.number().min(-10).max(60),
  humidity: z.number().min(0).max(100),
  simulated: z.boolean(),
});
