export const DISTRICTS = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota", "Jaffna",
  "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara", "Monaragala",
  "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
] as const;
export type District = (typeof DISTRICTS)[number];

/** Generous box around Sri Lanka, used to catch swapped or mistyped coordinates. */
export const BOUNDS = { minLat: 5.8, maxLat: 9.95, minLng: 79.4, maxLng: 82.0 } as const;
