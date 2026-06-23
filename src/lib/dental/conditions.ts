import type { ToothCondition, GingivaCondition } from "@/types/dental";

export interface MaterialSpec {
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  visible?: boolean;
}

const ENAMEL = "#f4ecd8";

export const TOOTH_CONDITION_LABEL: Record<ToothCondition, string> = {
  healthy: "Healthy",
  caries_early: "Caries — Early",
  caries_moderate: "Caries — Moderate",
  caries_advanced: "Caries — Advanced",
  filling: "Filling",
  crown: "Crown",
  implant: "Implant",
  missing: "Missing",
  wear: "Wear / Attrition",
  calculus: "Calculus",
  fracture: "Fracture",
};

export const GINGIVA_CONDITION_LABEL: Record<GingivaCondition, string> = {
  healthy: "Healthy",
  gingivitis: "Gingivitis",
  periodontitis: "Periodontitis",
  recession: "Recession",
  stomatitis: "Denture stomatitis",
  biofilm: "Biofilm",
};

export function toothMaterialFor(c: ToothCondition, severity = 1): MaterialSpec {
  switch (c) {
    case "healthy":
      return { color: ENAMEL, roughness: 0.35, metalness: 0.05 };
    case "caries_early":
      // chalky white spot
      return { color: "#e8dcb8", roughness: 0.7, metalness: 0 };
    case "caries_moderate":
      return { color: "#9c7a3f", roughness: 0.8 };
    case "caries_advanced":
      return { color: "#3a2412", roughness: 0.95, emissive: "#1a0a04", emissiveIntensity: 0.3 };
    case "filling":
      return { color: "#cfd2d6", roughness: 0.3, metalness: 0.6 };
    case "crown":
      return { color: "#f8f6ef", roughness: 0.15, metalness: 0.1 };
    case "implant":
      return { color: "#8a8d92", roughness: 0.2, metalness: 0.9 };
    case "missing":
      return { color: ENAMEL, visible: false };
    case "wear":
      return { color: "#d8caa6", roughness: 0.9 };
    case "calculus":
      return { color: "#c9b27a", roughness: 0.95 };
    case "fracture":
      return {
        color: "#d8c9a3",
        emissive: "#220000",
        emissiveIntensity: 0.4 * (severity || 1),
        roughness: 0.6,
      };
  }
}

export function gingivaMaterialFor(c: GingivaCondition, severity = 1): MaterialSpec {
  switch (c) {
    case "healthy":
      return { color: "#d97a85", roughness: 0.7 };
    case "gingivitis":
      return { color: "#c83a45", emissive: "#3a0008", emissiveIntensity: 0.25, roughness: 0.55 };
    case "periodontitis":
      return { color: "#8a1f2a", emissive: "#3a0008", emissiveIntensity: 0.35, roughness: 0.5 };
    case "recession":
      return { color: "#b86872", roughness: 0.8 };
    case "stomatitis":
      return { color: "#b22a3a", emissive: "#440010", emissiveIntensity: 0.3, roughness: 0.5 };
    case "biofilm":
      return { color: "#b48a55", roughness: 0.95 };
  }
}

export const CONDITION_SWATCH: Record<ToothCondition, string> = {
  healthy: "#e8e8e8",
  caries_early: "#e8dcb8",
  caries_moderate: "#9c7a3f",
  caries_advanced: "#3a2412",
  filling: "#cfd2d6",
  crown: "#f8f6ef",
  implant: "#8a8d92",
  missing: "#1f2937",
  wear: "#d8caa6",
  calculus: "#c9b27a",
  fracture: "#ef4444",
};
