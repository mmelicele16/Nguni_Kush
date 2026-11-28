export type AdministrativeBranchStatus = "active" | "inactive";

export interface OrganizationProfile {
  readonly id: string;
  readonly displayName: string;
  readonly address: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
  readonly updatedAt: string;
}

export interface OperatingDay {
  readonly day: string;
  readonly closed: boolean;
  readonly opensAt: string;
  readonly closesAt: string;
}

export interface ManagedBranch {
  readonly id: string;
  readonly displayName: string;
  readonly address: string;
  readonly contactName: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
  readonly administrativeStatus: AdministrativeBranchStatus;
  readonly operatingHours: readonly OperatingDay[];
  readonly updatedAt: string;
}

export interface OrganizationUpdate {
  readonly displayName: string;
  readonly address: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
}

export interface BranchUpdate {
  readonly displayName: string;
  readonly address: string;
  readonly contactName: string;
  readonly contactEmail: string;
  readonly contactPhone: string;
  readonly administrativeStatus: AdministrativeBranchStatus;
  readonly operatingHours: readonly OperatingDay[];
}

export interface LocalAuditEvent {
  readonly id: number;
  readonly scope: "organization" | "branch";
  readonly targetId: string;
  readonly action: string;
  readonly actor: string;
  readonly occurredAt: string;
  readonly changes: Readonly<Record<string, { readonly before: unknown; readonly after: unknown }>>;
}

export interface ManagementDataSource {
  getOrganization(): Promise<OrganizationProfile>;
  updateOrganization(input: OrganizationUpdate, actor?: string): Promise<OrganizationProfile>;
  listBranches(options?: { readonly includeInactive?: boolean }): Promise<readonly ManagedBranch[]>;
  getBranch(id: string): Promise<ManagedBranch | null>;
  updateBranch(id: string, input: BranchUpdate, actor?: string): Promise<ManagedBranch | null>;
  listActivity(): Promise<readonly LocalAuditEvent[]>;
}
