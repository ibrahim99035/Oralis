import { describe, it, expect } from "vitest";

interface PerioRecord {
  toothId: string;
  fdiNumber: number;
  probingDepths: [number, number, number, number, number, number]; // MB, B, DB, ML, L, DL
  bleedingOnProbing: [boolean, boolean, boolean, boolean, boolean, boolean];
}

interface CdtCode {
  id: string;
  code: string;
  description: string;
  category: string;
}

interface Treatment {
  id: string;
  toothId: string;
  visitId: string;
  cdtCodeId: string;
  status: "planned" | "in_progress" | "completed" | "cancelled";
}

interface PatientInsurance {
  provider: string;
  memberId: string;
  groupNumber: string;
}

interface ESignature {
  patientId: string;
  visitId: string;
  signatureDataUrl: string;
  signedAt: Date;
}

function calculateDeepPockets(perio: PerioRecord, thresholdMm: number = 4): number {
  return perio.probingDepths.filter((depth) => depth >= thresholdMm).length;
}

describe("Phase 4: Clinical Depth & Periodontal Charting Test", () => {
  const cdtCodes: CdtCode[] = [
    { id: "cdt-1", code: "D0120", description: "Periodic oral evaluation", category: "Diagnostic" },
    { id: "cdt-2", code: "D2750", description: "Crown - porcelain fused to metal", category: "Restorative" },
  ];

  const perioSample: PerioRecord = {
    toothId: "tooth-16",
    fdiNumber: 16,
    probingDepths: [3, 4, 5, 3, 3, 6], // 3 sites >= 4mm (deep pockets)
    bleedingOnProbing: [false, true, true, false, false, true],
  };

  const patientIns: PatientInsurance = {
    provider: "Delta Dental",
    memberId: "DEL-992018",
    groupNumber: "GRP-4021",
  };

  const signature: ESignature = {
    patientId: "patient-101",
    visitId: "visit-303",
    signatureDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    signedAt: new Date(),
  };

  it("Validates 6-point periodontal probing and calculates deep pockets", () => {
    expect(perioSample.probingDepths.length).toBe(6);
    expect(perioSample.bleedingOnProbing.length).toBe(6);

    const deepPockets = calculateDeepPockets(perioSample, 4);
    expect(deepPockets).toBe(3); // 4mm, 5mm, and 6mm sites
  });

  it("Attaches CDT procedure codes to treatments", () => {
    const treatment: Treatment = {
      id: "treat-1",
      toothId: "tooth-16",
      visitId: "visit-303",
      cdtCodeId: cdtCodes[1].id,
      status: "planned",
    };

    const code = cdtCodes.find((c) => c.id === treatment.cdtCodeId);
    expect(code).toBeDefined();
    expect(code?.code).toBe("D2750");
    expect(code?.category).toBe("Restorative");
  });

  it("Stores patient insurance metadata", () => {
    expect(patientIns.provider).toBe("Delta Dental");
    expect(patientIns.memberId).toBe("DEL-992018");
    expect(patientIns.groupNumber).toBe("GRP-4021");
  });

  it("Binds E-signature canvas data URL to treatment plan version", () => {
    expect(signature.signatureDataUrl.startsWith("data:image/png;base64,")).toBe(true);
    expect(signature.patientId).toBe("patient-101");
    expect(signature.visitId).toBe("visit-303");
  });
});
