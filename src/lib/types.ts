import type { SpeciesId } from "./species";
import type { District } from "./districts";

export type Account = {
  id: string;
  email: string;
  name: string;
  organisation?: string;
  /** What the person came to do. It orders the dashboard and grants nothing. */
  intent: "plant" | "pledge";
  admin: boolean;
  passwordHash: string;
  /** Raised to sign every device out. */
  sessionVersion: number;
  /** Proven staking address. It identifies the wallet. */
  wallet?: string;
  /** Where certificates are sent. */
  receiveAddress?: string;
  createdAt: string;
};

export type Program = {
  id: string;
  name: string;
  summary: string;
  district: District;
  lat: number;
  lng: number;
  species: SpeciesId[];
  goal: number;
  /** Test ADA asked for each tree. */
  adaPerTree: number;
  open: boolean;
  pledged: number;
  planted: number;
  createdAt: string;
};

export type Certificate = {
  state: "issuing" | "sent" | "confirmed" | "failed";
  recordHash: string;
  recipient: string;
  attemptAt: string;
  txHash?: string;
  policyId?: string;
  assetName?: string;
  /** After this moment an unseen transaction can no longer land. */
  expiresAt?: string;
  confirmedAt?: string;
  network?: string;
  problem?: string;
};

export type Planting = {
  /** Public code, for example RR-7KX2QD. */
  id: string;
  planterId: string | null;
  planterName: string;
  programId?: string;
  pledgeId?: string;
  species: SpeciesId;
  quantity: number;
  district: District;
  lat: number;
  lng: number;
  plantedOn: string;
  photoId?: string;
  photoHash?: string;
  note?: string;
  status: "submitted" | "approved" | "rejected";
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
  certificate?: Certificate;
  latestHeightCm?: number;
  checkInCount: number;
  sample?: boolean;
};

export type CheckIn = {
  id: string;
  plantingId: string;
  accountId: string | null;
  on: string;
  heightCm: number;
  condition: "thriving" | "struggling" | "lost";
  note?: string;
  photoId?: string;
  createdAt: string;
};

export type Pledge = {
  id: string;
  accountId: string;
  donorName: string;
  programId: string;
  programName: string;
  quantity: number;
  /** Trees already covered by a planting. */
  matched: number;
  lovelace: number;
  wallet: string;
  state: "unsigned" | "sent" | "confirmed" | "expired";
  unsignedTx?: string;
  txHash?: string;
  expiresAt: string;
  createdAt: string;
  network: string;
};

export type Reading = {
  id: string;
  plantingId: string;
  at: string;
  soilMoisture: number;
  airTemperature: number;
  humidity: number;
  simulated: boolean;
};

export type Photo = { id: string; ownerId: string; sha256: string; bytes: number; createdAt: string };

export type Challenge = {
  id: string;
  stake: string;
  address?: string;
  accountId?: string;
  purpose: "signin" | "link";
  message: string;
  expiresAt: string;
};

export type Collections = {
  accounts: Account;
  /** Uniqueness indexes: the document id is the normalised value. */
  emails: { id: string; accountId: string };
  wallets: { id: string; accountId: string };
  programs: Program;
  plantings: Planting;
  checkins: CheckIn;
  pledges: Pledge;
  readings: Reading;
  photos: Photo;
  challenges: Challenge;
  limits: { id: string; count: number; expiresAt: string };
  locks: { id: string; until: string; txHash?: string };
};
