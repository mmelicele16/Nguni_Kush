import { describe, expect, it } from "vitest";
import { operatingDayNames, validateBranchUpdate, validateOrganizationUpdate } from "./validation";

const organization = {
  displayName: "Nguni_Kush local draft",
  address: "",
  contactEmail: "",
  contactPhone: "",
};

const branch = {
  displayName: "Branch preview",
  address: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  administrativeStatus: "active",
  operatingHours: operatingDayNames.map((day) => ({ day, closed: false, opensAt: "", closesAt: "" })),
};

describe("management input validation", () => {
  it("accepts valid organization input, including intentional empty optional values", () => {
    expect(validateOrganizationUpdate(organization)).toEqual({
      value: organization,
      issues: [],
    });
  });

  it("rejects an absent field, null, non-text values, and unexpected organization fields distinctly", () => {
    const missing = { ...organization } as Record<string, unknown>;
    delete missing.address;
    expect(validateOrganizationUpdate(missing).issues).toContainEqual({
      field: "address",
      message: "Address must be included in the update.",
    });

    for (const field of ["displayName", "address", "contactEmail", "contactPhone"] as const) {
      const withoutField = { ...organization } as Record<string, unknown>;
      delete withoutField[field];
      expect(validateOrganizationUpdate(withoutField).issues.some((issue) => issue.field === field && issue.message.includes("included"))).toBe(true);
    }

    expect(validateOrganizationUpdate({ ...organization, address: null }).issues).toContainEqual({
      field: "address",
      message: "Address cannot be null; use an empty string when it is unset.",
    });

    for (const malformed of [{}, [], 42, false]) {
      const result = validateOrganizationUpdate({ ...organization, address: malformed });
      expect(result.value).toBeUndefined();
      expect(result.issues.some((issue) => issue.field === "address" && issue.message.includes("must be text"))).toBe(true);
    }

    expect(validateOrganizationUpdate({ ...organization, branchId: "unexpected" }).issues).toContainEqual({
      field: "branchId",
      message: "This field is not accepted.",
    });
  });

  it("requires each field in full updates while preserving optional empty-string behavior", () => {
    const missingName = { ...organization } as Record<string, unknown>;
    delete missingName.displayName;
    expect(validateOrganizationUpdate(missingName).issues).toContainEqual({
      field: "displayName",
      message: "Name must be included in the update.",
    });
    expect(validateOrganizationUpdate({ ...organization, displayName: " " }).issues).toContainEqual({
      field: "displayName",
      message: "Name must be between 2 and 100 characters.",
    });
  });

  it("accepts valid branch data with unset contact fields and optional hours", () => {
    expect(validateBranchUpdate(branch)).toEqual({ value: branch, issues: [] });
    expect(validateBranchUpdate({ ...branch, operatingHours: branch.operatingHours.map((day, index) => index === 0 ? { ...day, closed: true } : day) }).issues).toEqual([]);
  });

  it("rejects malformed text field types for all branch text fields", () => {
    const textFields = ["displayName", "address", "contactName", "contactEmail", "contactPhone"] as const;
    const malformedValues: unknown[] = [null, {}, [], 17, true];

    for (const field of textFields) {
      const withoutField = { ...branch } as Record<string, unknown>;
      delete withoutField[field];
      expect(validateBranchUpdate(withoutField).issues.some((issue) => issue.field === field && issue.message.includes("included"))).toBe(true);

      for (const malformed of malformedValues) {
        const result = validateBranchUpdate({ ...branch, [field]: malformed });
        expect(result.value, `${field}=${String(malformed)}`).toBeUndefined();
        expect(result.issues.some((issue) => issue.field === field)).toBe(true);
      }
    }
  });

  it("rejects missing status and hours, nulls, and malformed values in other branch mutations", () => {
    const missingStatus = { ...branch } as Record<string, unknown>;
    delete missingStatus.administrativeStatus;
    expect(validateBranchUpdate(missingStatus).issues).toContainEqual({
      field: "administrativeStatus",
      message: "Administrative status must be included.",
    });

    for (const status of [null, {}, [], 1, true]) {
      expect(validateBranchUpdate({ ...branch, administrativeStatus: status }).value).toBeUndefined();
    }
    expect(validateBranchUpdate({ ...branch, administrativeStatus: null }).issues).toContainEqual({
      field: "administrativeStatus",
      message: "Administrative status cannot be null.",
    });

    const missingHours = { ...branch } as Record<string, unknown>;
    delete missingHours.operatingHours;
    expect(validateBranchUpdate(missingHours).issues).toContainEqual({
      field: "operatingHours",
      message: "Operating hours must be included in the update.",
    });
    for (const operatingHours of [null, {}, "weekdays", 12, false]) {
      expect(validateBranchUpdate({ ...branch, operatingHours }).value).toBeUndefined();
    }
    expect(validateBranchUpdate({ ...branch, operatingHours: null }).issues).toContainEqual({
      field: "operatingHours",
      message: "Operating hours cannot be null; provide seven day entries.",
    });
  });

  it("rejects missing, null, wrong-type, and unexpected operating-day fields", () => {
    const withDayChange = (change: (day: Record<string, unknown>) => void) => {
      const operatingHours = branch.operatingHours.map((day) => ({ ...day })) as Array<Record<string, unknown>>;
      change(operatingHours[0]);
      return validateBranchUpdate({ ...branch, operatingHours });
    };

    expect(withDayChange((day) => { delete day.opensAt; }).issues.some((issue) => issue.field === "operatingHours.0.opensAt" && issue.message.includes("included"))).toBe(true);
    expect(withDayChange((day) => { day.closesAt = null; }).issues.some((issue) => issue.field === "operatingHours.0.closesAt" && issue.message.includes("cannot be null"))).toBe(true);
    expect(withDayChange((day) => { day.opensAt = []; }).issues.some((issue) => issue.field === "operatingHours.0.opensAt" && issue.message.includes("must be text"))).toBe(true);
    expect(withDayChange((day) => { day.closed = null; }).issues.some((issue) => issue.field === "operatingHours.0.closed" && issue.message.includes("cannot be null"))).toBe(true);
    expect(withDayChange((day) => { day.unknown = "value"; }).issues.some((issue) => issue.field === "operatingHours.0.unknown")).toBe(true);

    const missingDay = { ...branch.operatingHours[0] } as Record<string, unknown>;
    delete missingDay.day;
    const result = validateBranchUpdate({ ...branch, operatingHours: [missingDay, ...branch.operatingHours.slice(1)] });
    expect(result.issues.some((issue) => issue.field === "operatingHours.0.day" && issue.message.includes("included"))).toBe(true);
  });

  it("rejects invalid email, malformed hours, and unexpected top-level properties", () => {
    const invalidEmail = validateOrganizationUpdate({ ...organization, contactEmail: "bad" });
    expect(invalidEmail.value).toBeUndefined();
    expect(invalidEmail.issues.map((issue) => issue.field)).toContain("contactEmail");

    const invalidHours = validateBranchUpdate({
      ...branch,
      operatingHours: branch.operatingHours.map((day, index) => index === 0
        ? { ...day, opensAt: "09:00" }
        : index === 1 ? { ...day, opensAt: "18:00", closesAt: "10:00" } : day),
    });
    expect(invalidHours.value).toBeUndefined();
    expect(invalidHours.issues.filter((issue) => issue.field.startsWith("operatingHours."))).toHaveLength(2);

    expect(validateBranchUpdate({ ...branch, branchId: "another-branch" }).issues).toContainEqual({
      field: "branchId",
      message: "This field is not accepted.",
    });
  });
});
