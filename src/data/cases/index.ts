import type { DentalCase, ToothData, GingivaData } from "@/types/dental";
import { ALL_TEETH } from "@/lib/dental/fdi";

// Load all case JSON files in this folder via Vite glob.
const modules = import.meta.glob<{ default: DentalCase }>("./*.json", { eager: true });

function normalize(c: DentalCase): DentalCase {
  const map = new Map(c.teeth.map((t) => [t.fdi, t]));
  const full: ToothData[] = ALL_TEETH.map(
    (fdi) => map.get(fdi) ?? { fdi, condition: "healthy", severity: 0 },
  );
  const gMap = new Map(c.gingiva.map((g) => [g.arch, g]));
  const gingiva: GingivaData[] = (["upper", "lower"] as const).map(
    (a) => gMap.get(a) ?? { arch: a, condition: "healthy", severity: 0 },
  );
  return { ...c, teeth: full, gingiva };
}

export const cases: DentalCase[] = Object.values(modules)
  .map((m) => normalize(m.default))
  .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
