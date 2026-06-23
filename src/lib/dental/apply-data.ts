import * as THREE from "three";
import type { DentalCase } from "@/types/dental";
import { toothMaterialFor, gingivaMaterialFor, type MaterialSpec } from "./conditions";
import { meshName } from "./fdi";

/**
 * Walk a three.js root and apply per-mesh material updates from a DentalCase.
 * Expects meshes named: tooth_<FDI>, gingiva_upper, gingiva_lower, denture_base.
 */
export function applyDentalData(root: THREE.Object3D, c: DentalCase, selectedFdi: string | null) {
  const toothByName = new Map(c.teeth.map((t) => [meshName(t.fdi), t]));
  const gingivaByName = new Map(c.gingiva.map((g) => [`gingiva_${g.arch}`, g]));

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!(mesh as any).isMesh) return;

    const tooth = toothByName.get(mesh.name);
    if (tooth) {
      const spec = toothMaterialFor(tooth.condition, tooth.severity ?? 1);
      applyMaterial(mesh, spec);
      const visible = tooth.visible !== false && tooth.condition !== "missing";
      mesh.visible = visible;
      if (selectedFdi && mesh.name === meshName(selectedFdi)) {
        applyMaterial(mesh, {
          ...spec,
          emissive: "#22d3ee",
          emissiveIntensity: 0.6,
        });
      }
      return;
    }

    const ging = gingivaByName.get(mesh.name);
    if (ging) {
      applyMaterial(mesh, gingivaMaterialFor(ging.condition, ging.severity ?? 1));
      return;
    }
  });
}

function applyMaterial(mesh: THREE.Mesh, spec: MaterialSpec) {
  const mat = mesh.material as THREE.MeshStandardMaterial;
  if (!(mat as any).isMeshStandardMaterial) return;
  if (spec.color) mat.color.set(spec.color);
  mat.emissive.set(spec.emissive ?? "#000000");
  mat.emissiveIntensity = spec.emissiveIntensity ?? 0;
  mat.roughness = spec.roughness ?? 0.5;
  mat.metalness = spec.metalness ?? 0;
  mat.transparent = (spec.opacity ?? 1) < 1;
  mat.opacity = spec.opacity ?? 1;
  mat.needsUpdate = true;
}
