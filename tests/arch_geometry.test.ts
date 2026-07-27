import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { buildArchGroup } from "../src/lib/dental/build-arch";

describe("Phase 3: 3D Arch Geometry & Bounding Box Intersection Test", () => {
  it("Upper and Lower arches NEVER intersect when arch='both' (zero bounding box collision)", () => {
    const upperGroup = buildArchGroup("upper");
    const lowerGroup = buildArchGroup("lower");

    // Force update matrix world to compute accurate bounding boxes
    upperGroup.updateMatrixWorld(true);
    lowerGroup.updateMatrixWorld(true);

    const boxUpper = new THREE.Box3().setFromObject(upperGroup);
    const boxLower = new THREE.Box3().setFromObject(lowerGroup);

    // Bounding boxes must NOT intersect
    const intersects = boxUpper.intersectsBox(boxLower);
    expect(intersects).toBe(false);

    // Assert vertical clearance (Y-axis distance)
    const upperMinY = boxUpper.min.y;
    const lowerMaxY = boxLower.max.y;
    expect(upperMinY - lowerMaxY).toBeGreaterThan(5.0); // At least 5 units of clear vertical gap
  });

  it("Width-aware tooth spacing places teeth at distinct non-overlapping positions", () => {
    const upperGroup = buildArchGroup("upper");
    const toothPositions: { fdi: string; x: number; z: number }[] = [];

    upperGroup.children.forEach((child) => {
      if (child.name.startsWith("tooth_")) {
        toothPositions.push({
          fdi: child.userData.fdi,
          x: child.position.x,
          z: child.position.z,
        });
      }
    });

    expect(toothPositions.length).toBe(16); // 16 teeth in upper arch

    // Verify all tooth positions are distinct
    for (let i = 0; i < toothPositions.length; i++) {
      for (let j = i + 1; j < toothPositions.length; j++) {
        const dist = Math.hypot(
          toothPositions[i].x - toothPositions[j].x,
          toothPositions[i].z - toothPositions[j].z
        );
        expect(dist).toBeGreaterThan(1.8); // Teeth are properly spaced along the arc
      }
    }
  });

  it("Gingiva meshes exist with correct naming convention", () => {
    const upperGroup = buildArchGroup("upper");
    const lowerGroup = buildArchGroup("lower");

    const gingivaUpper = upperGroup.getObjectByName("gingiva_upper");
    const gingivaLower = lowerGroup.getObjectByName("gingiva_lower");

    expect(gingivaUpper).toBeDefined();
    expect(gingivaLower).toBeDefined();
    expect(gingivaUpper?.type).toBe("Mesh");
    expect(gingivaLower?.type).toBe("Mesh");
  });
});
