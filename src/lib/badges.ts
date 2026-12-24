import type { Planting, Pledge } from "./types";

export type Badge = { id: string; name: string; how: string; earned: boolean };

/** Badges are worked out from approved records each time, never stored. */
export function badgesFor(plantings: Planting[], pledges: Pledge[]): Badge[] {
  const approved = plantings.filter((p) => p.status === "approved");
  const trees = approved.reduce((n, p) => n + p.quantity, 0);
  const species = new Set(approved.map((p) => p.species)).size;
  const kept = approved.some((p) => p.checkInCount >= 3);
  const pledged = pledges.filter((p) => p.state === "confirmed").reduce((n, p) => n + p.quantity, 0);
  return [
    { id: "first", name: "First line", how: "Have one planting approved", earned: approved.length > 0 },
    { id: "grove", name: "Grove", how: "Reach 10 approved trees", earned: trees >= 10 },
    { id: "forest", name: "Forest edge", how: "Reach 100 approved trees", earned: trees >= 100 },
    { id: "mixed", name: "Mixed canopy", how: "Plant 3 different species", earned: species >= 3 },
    { id: "keeper", name: "Keeper", how: "Check in 3 times on one planting", earned: kept },
    { id: "backer", name: "Backer", how: "Have one pledge confirmed", earned: pledged > 0 },
  ];
}
