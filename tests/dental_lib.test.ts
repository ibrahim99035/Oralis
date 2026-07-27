import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { ALL_TEETH, UPPER_ARCH, LOWER_ARCH_LR, archOf, toothType, meshName } from "../src/lib/dental/fdi";
import { toothMaterialFor, gingivaMaterialFor, TOOTH_CONDITION_LABEL } from "../src/lib/dental/conditions";
import { applyDentalData } from "../src/lib/dental/apply-data";
import { scrubPHIFromContext } from "../src/lib/lovable-error-reporting";

describe("Phase 5: Core Dental Lib Unit Tests", () => {
  it("FDI numbering helper functions behave correctly", () => {
    expect(ALL_TEETH.length).toBe(32);
    expect(UPPER_ARCH.length).toBe(16);
    expect(LOWER_ARCH_LR.length).toBe(16);

    expect(archOf("11")).toBe("upper");
    expect(archOf("21")).toBe("upper");
    expect(archOf("31")).toBe("lower");
    expect(archOf("41")).toBe("lower");

    expect(toothType("11")).toBe("incisor");
    expect(toothType("13")).toBe("canine");
    expect(toothType("14")).toBe("premolar");
    expect(toothType("16")).toBe("molar");

    expect(meshName("11")).toBe("tooth_11");
  });

  it("Condition material mappings return correct PBR specifications", () => {
    const healthySpec = toothMaterialFor("healthy");
    expect(healthySpec.roughness).toBe(0.35);

    const missingSpec = toothMaterialFor("missing");
    expect(missingSpec.visible).toBe(false);

    const gingivaSpec = gingivaMaterialFor("gingivitis");
    expect(gingivaSpec.emissive).toBeDefined();

    expect(TOOTH_CONDITION_LABEL["healthy"]).toBe("Healthy");
    expect(TOOTH_CONDITION_LABEL["caries_advanced"]).toBe("Caries — Advanced");
  });

  it("applyDentalData traverses Three.js scene graph and applies materials", () => {
    const root = new THREE.Group();
    const toothMesh = new THREE.Mesh(
      new THREE.BoxGeometry(),
      new THREE.MeshStandardMaterial()
    );
    toothMesh.name = "tooth_11";
    root.add(toothMesh);

    const mockCase = {
      id: "case-1",
      patient: "John Doe",
      createdAt: new Date().toISOString(),
      mode: "natural" as const,
      arch: "both" as const,
      teeth: [
        { fdi: "11", condition: "caries_advanced" as const, severity: 3 as const },
      ],
      gingiva: [],
    };

    applyDentalData(root, mockCase, "11");

    const mat = toothMesh.material as THREE.MeshStandardMaterial;
    expect(mat.emissive.getHexString()).toBe("22d3ee"); // Selected highlight emissive color
  });

  it("PHI scrubber redacts patient identifiers from analytics and error contexts", () => {
    const payload = {
      full_name: "Jane Smith",
      dob: "1985-04-12",
      phone: "+15550192837",
      medical_alerts: "Penicillin allergy",
      notes: "Severe pain on tooth 16",
      route: "/patients/101",
      errorCode: 500,
    };

    const clean = scrubPHIFromContext(payload);

    expect(clean.full_name).toBe("[REDACTED_PHI]");
    expect(clean.dob).toBe("[REDACTED_PHI]");
    expect(clean.phone).toBe("[REDACTED_PHI]");
    expect(clean.medical_alerts).toBe("[REDACTED_PHI]");
    expect(clean.notes).toBe("[REDACTED_PHI]");
    expect(clean.route).toBe("/patients/101");
    expect(clean.errorCode).toBe(500);
  });
});
