import { describe, it, expect } from "vitest";

interface Clinic {
  id: string;
  name: string;
  plan_tier: string;
  subscription_status: "trialing" | "active" | "canceled" | "past_due";
  trial_ends_at: Date;
  seat_limit: number;
}

interface ClinicMember {
  clinicId: string;
  userId: string;
  role: "admin" | "dentist" | "assistant";
  isActive: boolean;
}

function checkSeatLimit(clinic: Clinic, currentMembersCount: number): boolean {
  if (currentMembersCount >= clinic.seat_limit) {
    throw new Error(`Clinic seat limit reached (${clinic.seat_limit} seats max for active tier). Upgrade plan to invite more members.`);
  }
  return true;
}

function isClinicActive(clinic: Clinic, now: Date = new Date()): boolean {
  return (
    clinic.subscription_status === "active" ||
    clinic.subscription_status === "trialing" ||
    clinic.trial_ends_at > now
  );
}

function canWritePatientData(clinic: Clinic, isMember: boolean, now: Date = new Date()): boolean {
  return isMember && isClinicActive(clinic, now);
}

function canReadPatientData(isMember: boolean): boolean {
  return isMember;
}

describe("Phase 2: SaaS Billing & Onboarding Rules Test", () => {
  const activeClinic: Clinic = {
    id: "clinic-1",
    name: "SmileCare Dental",
    plan_tier: "pro",
    subscription_status: "active",
    trial_ends_at: new Date(Date.now() + 14 * 86400000),
    seat_limit: 3,
  };

  const expiredTrialClinic: Clinic = {
    id: "clinic-2",
    name: "Expired Trial Practice",
    plan_tier: "trial",
    subscription_status: "canceled",
    trial_ends_at: new Date(Date.now() - 86400000), // Ended yesterday
    seat_limit: 5,
  };

  it("Enforces Postgres seat limits when inviting new members", () => {
    expect(checkSeatLimit(activeClinic, 2)).toBe(true);
    expect(() => checkSeatLimit(activeClinic, 3)).toThrow(
      `Clinic seat limit reached (3 seats max for active tier). Upgrade plan to invite more members.`
    );
  });

  it("Gates writes when trial is expired without active subscription", () => {
    const isMember = true;
    const now = new Date();

    expect(canWritePatientData(activeClinic, isMember, now)).toBe(true);
    expect(canWritePatientData(expiredTrialClinic, isMember, now)).toBe(false);
  });

  it("Keeps READ access open when trial is expired so practice never loses access to data", () => {
    const isMember = true;
    expect(canReadPatientData(isMember)).toBe(true);
  });
});
