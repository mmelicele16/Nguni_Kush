import type { Database } from "@/data/sqlite/database.mjs";
import type {
  BranchUpdate,
  LocalAuditEvent,
  ManagedBranch,
  ManagementDataSource,
  OperatingDay,
  OrganizationProfile,
  OrganizationUpdate,
} from "@/features/management/domain/models";
import { getDevelopmentDatabase } from "./sqlite-core.mjs";

const localActor = "Local development user (not authenticated)" as const;
const organizationId = "development-organization";

type OrganizationRow = { id: string; display_name: string; address: string; contact_email: string; contact_phone: string; updated_at: string };
type BranchRow = { id: string; display_name: string; address: string; contact_name: string; contact_email: string; contact_phone: string; administrative_status: "active" | "inactive"; operating_hours_json: string; updated_at: string };
type AuditRow = { id: number; scope: "organization" | "branch"; target_id: string; action: string; actor: typeof localActor; occurred_at: string; changes_json: string };

export class SqliteManagementDataSource implements ManagementDataSource {
  constructor(private readonly database: Database = getDevelopmentDatabase()) {}

  async getOrganization(): Promise<OrganizationProfile> {
    return await this.readOrganization();
  }

  private async readOrganization(): Promise<OrganizationProfile> {
    const row = await this.database.prepare("SELECT * FROM organizations WHERE id = ?").get(organizationId) as OrganizationRow | undefined;
    if (!row) throw new Error("The local development organization seed is missing. Run npm run db:seed.");
    return mapOrganization(row);
  }

  async updateOrganization(input: OrganizationUpdate, actor: string = localActor): Promise<OrganizationProfile> {
    const updatedAt = new Date().toISOString();
    let after: OrganizationProfile;
    await this.inTransaction(async () => {
            const before = await this.readOrganization();
            after = { ...before, ...input, updatedAt };
            await this.database.prepare("UPDATE organizations SET display_name = ?, address = ?, contact_email = ?, contact_phone = ?, updated_at = ? WHERE id = ?")
                      .run(input.displayName, input.address, input.contactEmail, input.contactPhone, updatedAt, organizationId);
            await this.recordChanges("organization", organizationId, before, after, actor);
          });
    return await this.readOrganization();
  }

  async listBranches(options: { readonly includeInactive?: boolean } = {}): Promise<readonly ManagedBranch[]> {
    const query = options.includeInactive ? "SELECT * FROM branches ORDER BY id" : "SELECT * FROM branches WHERE administrative_status = 'active' ORDER BY id";
    return (await this.database.prepare(query).all() as BranchRow[]).map(mapBranch);
  }

  async getBranch(id: string): Promise<ManagedBranch | null> {
    return await this.readBranch(id);
  }

  private async readBranch(id: string): Promise<ManagedBranch | null> {
    const row = await this.database.prepare("SELECT * FROM branches WHERE id = ?").get(id) as BranchRow | undefined;
    return row ? mapBranch(row) : null;
  }

  async updateBranch(id: string, input: BranchUpdate, actor: string = localActor): Promise<ManagedBranch | null> {
    const updatedAt = new Date().toISOString();
    let exists = false;
    await this.inTransaction(async () => {
            const before = await this.readBranch(id);
            if (!before) return;
            exists = true;
            const after = { ...before, ...input, updatedAt };
            await this.database.prepare("UPDATE branches SET display_name = ?, address = ?, contact_name = ?, contact_email = ?, contact_phone = ?, administrative_status = ?, operating_hours_json = ?, updated_at = ? WHERE id = ?")
                      .run(input.displayName, input.address, input.contactName, input.contactEmail, input.contactPhone, input.administrativeStatus, JSON.stringify(input.operatingHours), updatedAt, id);
            await this.recordChanges("branch", id, before, after, actor);
          });
    return exists ? await this.readBranch(id) : null;
  }

  async listActivity(): Promise<readonly LocalAuditEvent[]> {
    return (await this.database.prepare("SELECT * FROM audit_events ORDER BY id DESC LIMIT 200").all() as AuditRow[]).map((row) => ({
      id: row.id,
      scope: row.scope,
      targetId: row.target_id,
      action: row.action,
      actor: row.actor,
      occurredAt: row.occurred_at,
      changes: JSON.parse(row.changes_json) as LocalAuditEvent["changes"],
    }));
  }

  private async inTransaction(operation: () => Promise<void> | void): Promise<void> {
    await this.database.transaction(async () => {
      await operation();

      });
  }

  private async recordChanges(scope: LocalAuditEvent["scope"], targetId: string, before: object, after: object, actor: string): Promise<void> {
    const previous = before as Record<string, unknown>;
    const next = after as Record<string, unknown>;
    const changes = Object.fromEntries(Object.keys(next)
      .filter((key) => key !== "updatedAt" && JSON.stringify(previous[key]) !== JSON.stringify(next[key]))
      .map((key) => [key, { before: previous[key], after: next[key] }]));
    if (Object.keys(changes).length === 0) return;
    await this.database.prepare("INSERT INTO audit_events (scope, target_id, action, actor, occurred_at, changes_json) VALUES (?, ?, ?, ?, ?, ?)")
            .run(scope, targetId, "updated", actor, new Date().toISOString(), JSON.stringify(changes));
  }
}

function mapOrganization(row: OrganizationRow): OrganizationProfile {
  return { id: row.id, displayName: row.display_name, address: row.address, contactEmail: row.contact_email, contactPhone: row.contact_phone, updatedAt: row.updated_at };
}

function mapBranch(row: BranchRow): ManagedBranch {
  return {
    id: row.id,
    displayName: row.display_name,
    address: row.address,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone,
    administrativeStatus: row.administrative_status,
    operatingHours: JSON.parse(row.operating_hours_json) as OperatingDay[],
    updatedAt: row.updated_at,
  };
}
