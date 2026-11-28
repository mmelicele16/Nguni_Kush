import { developmentStorefrontFixtures } from "./storefront-fixtures";

/** Local-only workspace structure. Empty collections are intentional, not live records. */
export const developmentWorkspaceFixtures = {
  organization: {
    displayName: "Nguni_Kush",
    contextLabel: "Provisional development organisation",
  },
  branches: developmentStorefrontFixtures.branches,
  branchSettings: [],
  staff: [],
  internalRecords: [],
  branchMedia: [],
  activity: [],
  approvals: [],
  complianceEvidence: [],
  auditEvents: [],
  reportDefinitions: [],
  roles: [],
} as const;
