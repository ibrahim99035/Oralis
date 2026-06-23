export type ToothCondition =
  | "healthy"
  | "caries_early"
  | "caries_moderate"
  | "caries_advanced"
  | "filling"
  | "crown"
  | "implant"
  | "missing"
  | "wear"
  | "calculus"
  | "fracture";

export type GingivaCondition =
  | "healthy"
  | "gingivitis"
  | "periodontitis"
  | "recession"
  | "stomatitis"
  | "biofilm";

export interface ToothData {
  fdi: string; // e.g. "11"
  condition: ToothCondition;
  severity?: 0 | 1 | 2 | 3; // 0 none, 3 severe
  shade?: string; // e.g. "A2"
  surfaces_affected?: string[];
  mobility_grade?: number;
  notes?: string;
  attachments?: string[];
  visible?: boolean;
}

export interface GingivaData {
  arch: "upper" | "lower";
  condition: GingivaCondition;
  severity?: 0 | 1 | 2 | 3;
  notes?: string;
}

export interface DentalCase {
  id: string;
  patient: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  createdAt: string; // ISO
  diagnosis?: string;
  mode: "natural" | "denture" | "both";
  arch: "upper" | "lower" | "both";
  teeth: ToothData[];
  gingiva: GingivaData[];
  notes?: string;
}
