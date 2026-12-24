/** Trees commonly used in Sri Lankan planting, with the shape used to draw them. */
export const SPECIES = {
  na: { name: "Na (Ceylon ironwood)", latin: "Mesua ferrea", form: "cone", matureM: 20 },
  mango: { name: "Mango", latin: "Mangifera indica", form: "dome", matureM: 18 },
  neem: { name: "Neem", latin: "Azadirachta indica", form: "spread", matureM: 16 },
  jackfruit: { name: "Jackfruit", latin: "Artocarpus heterophyllus", form: "oval", matureM: 17 },
  mahogany: { name: "Mahogany", latin: "Swietenia macrophylla", form: "tall", matureM: 28 },
  kumbuk: { name: "Kumbuk", latin: "Terminalia arjuna", form: "spread", matureM: 24 },
  coconut: { name: "Coconut", latin: "Cocos nucifera", form: "palm", matureM: 22 },
  mangrove: { name: "Red mangrove", latin: "Rhizophora mucronata", form: "stilt", matureM: 9 },
} as const;

export type SpeciesId = keyof typeof SPECIES;
export type TreeForm = (typeof SPECIES)[SpeciesId]["form"];
export const SPECIES_IDS = Object.keys(SPECIES) as [SpeciesId, ...SpeciesId[]];
