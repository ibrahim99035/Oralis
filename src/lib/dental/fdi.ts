// FDI tooth numbering. Quadrants 1-4 are permanent.
// 1: upper right, 2: upper left, 3: lower left, 4: lower right.
// Each quadrant: 1..8 from central incisor outward.

export const UPPER_RIGHT = ["18", "17", "16", "15", "14", "13", "12", "11"];
export const UPPER_LEFT = ["21", "22", "23", "24", "25", "26", "27", "28"];
export const LOWER_LEFT = ["31", "32", "33", "34", "35", "36", "37", "38"];
export const LOWER_RIGHT = ["48", "47", "46", "45", "44", "43", "42", "41"];

export const UPPER_ARCH = [...UPPER_RIGHT, ...UPPER_LEFT]; // 16 teeth L→R
export const LOWER_ARCH = [...LOWER_RIGHT.slice().reverse(), ...LOWER_LEFT]; // 41..48 reversed → 48..41 then 31..38? keep consistent:
// We want lower from patient-right to patient-left as well:
export const LOWER_ARCH_ORDERED = [...LOWER_RIGHT, ...LOWER_LEFT.slice().reverse()].reverse();
// Simpler: lower right 48..41 then lower left 31..38
export const LOWER_ARCH_LR = ["48", "47", "46", "45", "44", "43", "42", "41", "31", "32", "33", "34", "35", "36", "37", "38"];

export const ALL_TEETH = [...UPPER_ARCH, ...LOWER_ARCH_LR];

export function archOf(fdi: string): "upper" | "lower" {
  return fdi[0] === "1" || fdi[0] === "2" ? "upper" : "lower";
}

// Tooth "type" used for procedural shaping.
export function toothType(fdi: string): "incisor" | "canine" | "premolar" | "molar" {
  const n = parseInt(fdi[1], 10);
  if (n <= 2) return "incisor";
  if (n === 3) return "canine";
  if (n <= 5) return "premolar";
  return "molar";
}

export function meshName(fdi: string) {
  return `tooth_${fdi}`;
}
