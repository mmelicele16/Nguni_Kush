import type { BranchUpdate, OperatingDay, OrganizationUpdate } from "./models";

export const operatingDayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export interface ValidationIssue {
  readonly field: string;
  readonly message: string;
}

type ValidationResult<T> = { readonly value?: T; readonly issues: readonly ValidationIssue[] };
type TextRules = { readonly required?: boolean; readonly maxLength: number; readonly minLength?: number };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const validEmail = (value: string) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function rejectUnexpectedFields(value: Record<string, unknown>, allowed: readonly string[], issues: ValidationIssue[], prefix = ""): void {
  const allowedFields = new Set(allowed);
  for (const field of Object.keys(value)) {
    if (!allowedFields.has(field)) issues.push({ field: prefix ? `${prefix}.${field}` : field, message: "This field is not accepted." });
  }
}

/**
 * Read one text field without coercing malformed input. Every update field must
 * be present; optional business values use an explicit empty string. Null is
 * rejected separately so it cannot be confused with an intentional blank.
 */
function readTextField(
  value: Record<string, unknown>,
  field: string,
  label: string,
  rules: TextRules,
  issues: ValidationIssue[],
  prefix = "",
): string | undefined {
  const issueField = prefix ? `${prefix}.${field}` : field;
  if (!Object.hasOwn(value, field)) {
    issues.push({ field: issueField, message: `${label} must be included in the update.` });
    return undefined;
  }

  const candidate = value[field];
  if (candidate === null) {
    issues.push({ field: issueField, message: `${label} cannot be null; use an empty string when it is unset.` });
    return undefined;
  }
  if (typeof candidate !== "string") {
    issues.push({ field: issueField, message: `${label} must be text${rules.required ? "" : "; use an empty string when it is unset"}.` });
    return undefined;
  }

  const text = candidate.trim();
  const minLength = rules.minLength ?? 0;
  if (rules.required && (text.length < minLength || text.length > rules.maxLength)) {
    issues.push({ field: issueField, message: `${label} must be between ${minLength} and ${rules.maxLength} characters.` });
    return undefined;
  }
  if (text.length > rules.maxLength) {
    issues.push({ field: issueField, message: `${label} must be ${rules.maxLength} characters or fewer.` });
    return undefined;
  }
  return text;
}

function validateCommonFields(value: Record<string, unknown>, issues: ValidationIssue[]) {
  const displayName = readTextField(value, "displayName", "Name", { required: true, minLength: 2, maxLength: 100 }, issues);
  const address = readTextField(value, "address", "Address", { maxLength: 240 }, issues);
  const contactEmail = readTextField(value, "contactEmail", "Contact email", { maxLength: 254 }, issues);
  const contactPhone = readTextField(value, "contactPhone", "Contact phone", { maxLength: 40 }, issues);

  if (contactEmail !== undefined && !validEmail(contactEmail)) {
    issues.push({ field: "contactEmail", message: "Enter a valid email address or leave it blank." });
  }

  return { displayName, address, contactEmail, contactPhone };
}

function hasTextFields(fields: ReturnType<typeof validateCommonFields>): fields is {
  readonly displayName: string;
  readonly address: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
} {
  return Object.values(fields).every((field) => field !== undefined);
}

export function validateOrganizationUpdate(input: unknown): ValidationResult<OrganizationUpdate> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit organisation details as an object." }] };

  const issues: ValidationIssue[] = [];
  rejectUnexpectedFields(input, ["displayName", "address", "contactEmail", "contactPhone"], issues);
  const fields = validateCommonFields(input, issues);
  if (issues.length || !hasTextFields(fields)) return { issues };

  return {
    value: {
      displayName: fields.displayName,
      address: fields.address,
      contactEmail: fields.contactEmail,
      contactPhone: fields.contactPhone,
    },
    issues,
  };
}

function readClosedField(value: Record<string, unknown>, issues: ValidationIssue[], prefix: string): boolean | undefined {
  if (!Object.hasOwn(value, "closed")) {
    issues.push({ field: `${prefix}.closed`, message: "Closed status must be included." });
    return undefined;
  }
  if (value.closed === null) {
    issues.push({ field: `${prefix}.closed`, message: "Closed status cannot be null." });
    return undefined;
  }
  if (typeof value.closed !== "boolean") {
    issues.push({ field: `${prefix}.closed`, message: "Closed status must be true or false." });
    return undefined;
  }
  return value.closed;
}

function readOperatingHours(input: Record<string, unknown>, issues: ValidationIssue[]): readonly OperatingDay[] | undefined {
  if (!Object.hasOwn(input, "operatingHours")) {
    issues.push({ field: "operatingHours", message: "Operating hours must be included in the update." });
    return undefined;
  }
  const candidate = input.operatingHours;
  if (candidate === null) {
    issues.push({ field: "operatingHours", message: "Operating hours cannot be null; provide seven day entries." });
    return undefined;
  }
  if (!Array.isArray(candidate)) {
    issues.push({ field: "operatingHours", message: "Operating hours must be an array of seven day entries." });
    return undefined;
  }
  if (candidate.length !== operatingDayNames.length) {
    issues.push({ field: "operatingHours", message: "Provide one operating-hours entry for each weekday." });
    return undefined;
  }

  const days: OperatingDay[] = [];
  candidate.forEach((entry, index) => {
    const prefix = `operatingHours.${index}`;
    if (!isRecord(entry)) {
      issues.push({ field: prefix, message: "Each operating-hours entry must be an object." });
      return;
    }

    rejectUnexpectedFields(entry, ["day", "closed", "opensAt", "closesAt"], issues, prefix);
    const day = readTextField(entry, "day", "Day", { required: true, minLength: 1, maxLength: 9 }, issues, prefix);
    const closed = readClosedField(entry, issues, prefix);
    const opensAt = readTextField(entry, "opensAt", "Opening time", { maxLength: 5 }, issues, prefix);
    const closesAt = readTextField(entry, "closesAt", "Closing time", { maxLength: 5 }, issues, prefix);

    if (day !== undefined && day !== operatingDayNames[index]) {
      issues.push({ field: `${prefix}.day`, message: "Operating days must appear once in Monday-to-Sunday order." });
    }
    if (closed === undefined || opensAt === undefined || closesAt === undefined || day === undefined) return;

    if (closed) {
      if (opensAt !== "" || closesAt !== "") {
        issues.push({ field: prefix, message: "Opening and closing times must be blank when the day is marked closed." });
      }
    } else {
      if ((opensAt !== "" || closesAt !== "") && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(opensAt) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(closesAt))) {
        issues.push({ field: prefix, message: "Enter both times in 24-hour HH:MM format, or leave both unset." });
      }
      if (opensAt && closesAt && closesAt <= opensAt) {
        issues.push({ field: prefix, message: "Closing time must be later than opening time." });
      }
    }

    days.push({ day, closed, opensAt, closesAt });
  });

  return issues.length === 0 ? days : undefined;
}

export function validateBranchUpdate(input: unknown): ValidationResult<BranchUpdate> {
  if (!isRecord(input)) return { issues: [{ field: "form", message: "Submit branch details as an object." }] };

  const issues: ValidationIssue[] = [];
  rejectUnexpectedFields(input, ["displayName", "address", "contactName", "contactEmail", "contactPhone", "administrativeStatus", "operatingHours"], issues);
  const commonFields = validateCommonFields(input, issues);
  const contactName = readTextField(input, "contactName", "Contact name", { maxLength: 120 }, issues);

  if (!Object.hasOwn(input, "administrativeStatus")) {
    issues.push({ field: "administrativeStatus", message: "Administrative status must be included." });
  } else if (input.administrativeStatus === null) {
    issues.push({ field: "administrativeStatus", message: "Administrative status cannot be null." });
  } else if (input.administrativeStatus !== "active" && input.administrativeStatus !== "inactive") {
    issues.push({ field: "administrativeStatus", message: "Choose an available administrative status." });
  }

  const operatingHours = readOperatingHours(input, issues);
  if (issues.length || !hasTextFields(commonFields) || contactName === undefined || operatingHours === undefined) return { issues };

  return {
    value: {
      ...commonFields,
      contactName,
      administrativeStatus: input.administrativeStatus as BranchUpdate["administrativeStatus"],
      operatingHours,
    },
    issues,
  };
}
