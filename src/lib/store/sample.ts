import type { District } from "../districts";
import type { SpeciesId } from "../species";
import type { CheckIn, Planting, Program, Reading } from "../types";

/**
 * Invented records for a site without a database. Every page that shows them
 * says so. They never carry a certificate, because none was ever issued.
 */
type Row = [code: string, species: SpeciesId, quantity: number, district: District, lat: number, lng: number, on: string, heightCm: number, planter: string, program?: string];

const ROWS: Row[] = [
  ["RR-S4MP01", "mangrove", 120, "Puttalam", 8.2304, 79.7702, "2025-02-08", 142, "Lagoon Restoration Group", "puttalam-lagoon"],
  ["RR-S4MP02", "na", 12, "Kandy", 7.2701, 80.6012, "2025-03-15", 88, "Hill School Nature Club"],
  ["RR-S4MP03", "kumbuk", 40, "Anuradhapura", 8.3452, 80.3885, "2025-04-22", 171, "Tank Keepers Society", "tank-catchment"],
  ["RR-S4MP04", "mango", 8, "Jaffna", 9.6684, 80.0171, "2025-05-30", 156, "Home Garden Network"],
  ["RR-S4MP05", "neem", 25, "Hambantota", 6.1429, 81.1212, "2025-06-14", 133, "Dry Zone Growers"],
  ["RR-S4MP06", "jackfruit", 15, "Kegalle", 7.2513, 80.3464, "2025-07-19", 119, "Village Orchard Circle"],
  ["RR-S4MP07", "mangrove", 200, "Puttalam", 8.2411, 79.7655, "2025-08-23", 97, "Lagoon Restoration Group", "puttalam-lagoon"],
  ["RR-S4MP08", "coconut", 30, "Kurunegala", 7.4863, 80.3647, "2025-10-04", 110, "Coconut Triangle Co-op"],
  ["RR-S4MP09", "mahogany", 18, "Ratnapura", 6.6828, 80.3992, "2025-11-16", 104, "Foothill Growers"],
  ["RR-S4MP10", "kumbuk", 35, "Polonnaruwa", 7.9403, 81.0188, "2026-01-25", 92, "Tank Keepers Society", "tank-catchment"],
  ["RR-S4MP11", "na", 20, "Galle", 6.0535, 80.221, "2026-03-07", 61, "Coastal Path Volunteers"],
  ["RR-S4MP12", "jackfruit", 10, "Matale", 7.4675, 80.6234, "2026-05-18", 73, "Village Orchard Circle"],
  ["RR-S4MP13", "neem", 22, "Trincomalee", 8.5874, 81.2152, "2026-08-09", 48, "Dry Zone Growers"],
  ["RR-S4MP14", "mango", 14, "Batticaloa", 7.731, 81.6747, "2026-10-11", 39, "Home Garden Network"],
];

const PROGRAMS: Omit<Program, "createdAt" | "planted">[] = [
  {
    id: "puttalam-lagoon",
    name: "Puttalam lagoon mangroves",
    summary: "Replanting red mangrove along bare stretches of the lagoon edge, where roots slow erosion and shelter young fish.",
    district: "Puttalam", lat: 8.236, lng: 79.768, species: ["mangrove"], goal: 1000, adaPerTree: 2, open: true, pledged: 410,
  },
  {
    id: "tank-catchment",
    name: "Village tank catchments",
    summary: "Kumbuk and neem above old irrigation tanks in the dry zone, to shade the banks and hold the soil.",
    district: "Anuradhapura", lat: 8.3452, lng: 80.3885, species: ["kumbuk", "neem"], goal: 400, adaPerTree: 4, open: true, pledged: 130,
  },
  {
    id: "school-gardens",
    name: "School fruit gardens",
    summary: "Mango and jackfruit in school grounds. Pupils measure the trees each term and add the check-ins.",
    district: "Kandy", lat: 7.2906, lng: 80.6337, species: ["mango", "jackfruit"], goal: 150, adaPerTree: 5, open: false, pledged: 0,
  },
];

export function sampleData() {
  const plantings: Planting[] = ROWS.map(([id, species, quantity, district, lat, lng, plantedOn, heightCm, planterName, programId]) => ({
    id, species, quantity, district, lat, lng, plantedOn, planterName, programId,
    planterId: null,
    status: "approved",
    createdAt: `${plantedOn}T09:00:00.000Z`,
    checkInCount: 3,
    latestHeightCm: heightCm,
    sample: true,
  }));
  const checkins: CheckIn[] = plantings.flatMap((p) => {
    const start = Date.parse(p.plantedOn);
    const step = Math.min(60, Math.floor((Date.parse("2026-12-20") - start) / 86400_000 / 4)) * 86400_000;
    return [0.45, 0.7, 1].map((share, i) => {
      const at = new Date(start + step * (i + 1)).toISOString();
      return {
        id: `${p.id}-${i}`, plantingId: p.id, accountId: null, on: at.slice(0, 10), createdAt: at,
        heightCm: Math.round(p.latestHeightCm! * share), condition: "thriving" as const,
      };
    });
  });
  const readings: Reading[] = Array.from({ length: 48 }, (_, h) => {
    const at = new Date(Date.parse("2026-12-18T00:00:00Z") + h * 3600_000).toISOString();
    const sun = Math.sin(((h - 7) / 24) * 2 * Math.PI);
    return {
      id: `RR-S4MP03-${h}`, plantingId: "RR-S4MP03", at, simulated: true,
      soilMoisture: Math.round(420 - h * 2.5 + (h > 30 ? 90 : 0)) / 10,
      airTemperature: Math.round((27 + sun * 4) * 10) / 10,
      humidity: Math.round(78 - sun * 12),
    };
  });
  const programs: Program[] = PROGRAMS.map((p) => ({
    ...p,
    createdAt: "2025-01-10T00:00:00.000Z",
    planted: plantings.filter((t) => t.programId === p.id).reduce((n, t) => n + t.quantity, 0),
  }));
  return { plantings, checkins, readings, programs };
}
