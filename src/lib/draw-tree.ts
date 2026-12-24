import { SPECIES, type SpeciesId } from "./species";

/** A tree in a 100-wide box, standing on y = height. Every part is one path. */
export type Drawing = {
  height: number;
  wood: string;
  /** Branches and stilt roots, drawn as lines. */
  limbs: string;
  crown: string;
  /** Lighter masses where light falls on the crown. */
  light: string;
  /** Young leaves, still red. */
  flush: string;
};

type Point = [x: number, y: number];
type Profile = (t: number) => number;

/** Small seeded generator, so one code always grows the same tree. */
function random(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const n = (v: number) => Math.round(v * 10) / 10;

// Half-width of a crown from its bottom (0) to its top (1).
const dome: Profile = (t) => Math.sqrt(1 - t ** 2.4) * (0.9 + 0.1 * Math.min(1, t * 6));
const egg: Profile = (t) => Math.sqrt(Math.max(0, 1 - (1.72 * t - 0.72) ** 2));
const spire: Profile = (t) => (1 - t) ** 0.78 * (0.72 + 0.28 * Math.min(1, t * 7));
const pad: Profile = (t) => Math.sqrt(Math.max(0, 1 - (1.35 * t - 0.35) ** 2));

export function drawTree(species: SpeciesId, seed: string): Drawing {
  const rnd = random(seed);
  const jitter = (amount: number) => (rnd() - 0.5) * 2 * amount;

  /** Points around a mass of leaves, clockwise from the lower left. */
  function outline(cx: number, bottom: number, half: number, tall: number, profile: Profile): Point[] {
    const raw: Point[] = [];
    for (let i = 0; i <= 40; i++) raw.push([cx - half * profile(i / 40), bottom - (tall * i) / 40]);
    for (let i = 40; i >= 0; i--) raw.push([cx + half * profile(i / 40), bottom - (tall * i) / 40]);
    raw.push(raw[0]);
    const step = Math.max(7.5, Math.min(11, half * 0.27));
    const points: Point[] = [raw[0]];
    let left = step;
    for (let i = 1; i < raw.length; i++) {
      let [x, y] = raw[i - 1];
      let gap = Math.hypot(raw[i][0] - x, raw[i][1] - y);
      while (gap >= left) {
        x += ((raw[i][0] - x) * left) / gap;
        y += ((raw[i][1] - y) * left) / gap;
        gap -= left;
        left = step * (0.82 + rnd() * 0.36);
        points.push([x + jitter(0.8), y + jitter(0.8)]);
      }
      left -= gap;
    }
    return points;
  }

  /** Joins the points with outward bulges, like clumps of leaves. */
  const clumps = (points: Point[]) =>
    points.reduce((d, [x, y], i) => {
      if (!i) return `M${n(x)} ${n(y)}`;
      const r = n(Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) * 0.58);
      return `${d}A${r} ${r} 0 0 1 ${n(x)} ${n(y)}`;
    }, "") + "Z";

  const crowns: string[] = [];
  const lights: string[] = [];
  const buds: Point[] = [];

  function mass(cx: number, bottom: number, half: number, tall: number, profile: Profile, tips: number) {
    const edge = outline(cx, bottom, half, tall, profile);
    crowns.push(clumps(edge));
    lights.push(clumps(outline(cx - half * 0.2, bottom - tall * 0.42, half * 0.52, tall * 0.44, profile)));
    if (half > 24) lights.push(clumps(outline(cx + half * 0.4, bottom - tall * 0.16, half * 0.32, tall * 0.24, pad)));
    const upper = edge.filter(([, y]) => y < bottom - tall * 0.45);
    for (let i = 0; i < tips; i++) buds.push(upper[Math.floor(((i + 0.3 + rnd() * 0.4) / tips) * upper.length)]);
  }

  const trunk = (height: number, top: number, w: number) => {
    const lean = jitter(2);
    return `M${n(50 - w * 1.5)} ${height}Q${n(50 - w * 0.8)} ${n(height - 8)} ${n(50 - w * 0.7)} ${n(height - 22)}L${n(49 + lean)} ${n(top)}L${n(51 + lean)} ${n(top)}L${n(50 + w * 0.7)} ${n(height - 22)}Q${n(50 + w * 0.8)} ${n(height - 8)} ${n(50 + w * 1.5)} ${height}Z`;
  };

  let height: number;
  let wood: string;
  let limbs = "";
  switch (SPECIES[species].form) {
    case "cone":
      height = 190;
      wood = trunk(height, 60, 3.4);
      mass(50, 164, 38, 148, spire, 7);
      break;
    case "dome":
      height = 132;
      wood = trunk(height, 60, 5);
      limbs = "M50 100Q40 88 30 80M50 98Q60 86 70 78";
      mass(50, 101, 42, 86, dome, 4);
      break;
    case "spread":
      height = 156;
      wood = trunk(height, 60, 4.6);
      limbs = "M50 112Q38 96 25 90M50 104Q62 90 76 82";
      mass(27, 100, 19, 36, pad, 1);
      mass(75, 92, 18, 34, pad, 1);
      mass(50 + jitter(2), 76, 35, 58, pad, 3);
      break;
    case "oval":
      height = 168;
      wood = trunk(height, 70, 4.4);
      mass(50, 136, 33, 120, egg, 3);
      break;
    case "tall":
      height = 214;
      wood = trunk(height, 60, 4);
      limbs = "M50 122Q42 106 33 98M50 116Q60 102 68 94";
      mass(50, 110, 35, 94, egg, 3);
      break;
    case "stilt":
      height = 106;
      wood = `M48 78L49 40L51 40L52 78Z`;
      limbs = [-37, -25, -12, 11, 24, 38].map((dx) => `M50 ${n(66 + Math.abs(dx) * 0.12)}Q${n(50 + dx * 0.8)} 68 ${n(50 + dx + jitter(2))} ${height}`).join("");
      mass(50, 68, 42, 54, dome, 3);
      break;
    case "palm":
      return palm(jitter);
  }
  return { height, wood, limbs, crown: crowns.join(""), light: lights.join(""), flush: buds.map(([x, y]) => sprig(x, y, Math.atan2(y - 70, x - 50), rnd)).join("") };
}

/** Two or three pointed leaves fanning out from the crown's edge. */
function sprig(x: number, y: number, outward: number, rnd: () => number): string {
  const up = outward * 0.45 - (Math.PI / 2) * 0.55;
  return [-0.55, 0, 0.55]
    .slice(0, rnd() > 0.4 ? 3 : 2)
    .map((spread) => {
      const a = up + spread;
      const long = 8.5 + rnd() * 3;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const [mx, my, side] = [x + dx * long * 0.5, y + dy * long * 0.5, 2.3];
      return `M${n(x)} ${n(y)}Q${n(mx - dy * side)} ${n(my + dx * side)} ${n(x + dx * long)} ${n(y + dy * long)}Q${n(mx + dy * side)} ${n(my - dx * side)} ${n(x)} ${n(y)}Z`;
    })
    .join("");
}

function palm(jitter: (a: number) => number): Drawing {
  const height = 204;
  const cx = 55 + jitter(3);
  const cy = 44;
  /** A frond arches out and droops; its blade tapers at both ends. */
  const frond = (side: number, lift: number, reach: number, thick: number) => {
    const [ex, ey] = [cx + side * reach, cy + 26 - lift * 0.6 + jitter(3)];
    const [mx, my] = [cx + side * reach * 0.6, cy - lift];
    return `M${n(cx)} ${cy}Q${n(mx)} ${n(my)} ${n(ex)} ${n(ey)}Q${n(mx - side * 3)} ${n(my + thick)} ${n(cx)} ${cy + 3}Z`;
  };
  return {
    height,
    wood: `M44 ${height}Q${n(cx - 9)} 130 ${n(cx - 2)} ${cy}L${n(cx + 2)} ${cy}Q${n(cx - 3)} 130 53 ${height}Z`,
    limbs: "",
    crown: [frond(-1, 2, 41, 15), frond(1, 2, 39, 15), frond(-1, 20, 36, 15), frond(1, 20, 35, 15), frond(-1, 38, 22, 17), frond(1, 38, 22, 17)].join(""),
    light: [frond(-1, 11, 40, 10), frond(1, 11, 38, 10), frond(-1, 30, 30, 11)].join(""),
    flush: `M${n(cx - 1.5)} ${cy}Q${n(cx - 4)} 24 ${n(cx + 1)} 6Q${n(cx + 4)} 24 ${n(cx + 1.5)} ${cy}Z`,
  };
}
