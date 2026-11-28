import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { connection } from "next/server";
import { WorkspaceEmptyState } from "@/components/workspace-empty-state";
import { WorkspaceShell } from "@/components/workspace-shell";
import type { WorkspaceNavItem } from "@/components/workspace-shell";
import type { LocalAuditEvent, ManagedBranch } from "@/features/management/domain/models";
import { ActivityList } from "@/features/management/components/activity-list";
import { BranchDirectory } from "@/features/management/components/branch-directory";
import { BranchForm } from "@/features/management/components/branch-form";
import { OrganizationForm } from "@/features/management/components/organization-form";
import { getManagementDataSource } from "@/server/management";
import { isRegulatedFeatureEnabled, regulatedFeatureLabels } from "@/lib/compliance/regulated-features";
import { ContentWorkspace } from "@/features/content-media/components/content-workspace";
import { MediaWorkspace } from "@/features/content-media/components/media-workspace";
import { getContentMediaDataSource } from "@/server/content-media";
import type { ContentCategory, InternalContentRecord, ManagedMedia } from "@/features/content-media/domain/models";
import { getServerPrincipal } from "@/features/identity/server/local-auth";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { StaffWorkspace, RoleWorkspace } from "@/features/identity/components/staff-workspace";
import { listRoles } from "@/features/identity/server/staff-service";
import { ComplianceWorkspace } from "@/features/compliance/components/compliance-workspace";
import { ComplianceAuditHistory } from "@/features/compliance/components/compliance-audit-history";

type BranchSection = "overview" | "settings" | "staff" | "records" | "media" | "activity" | "compliance";
type HeadOfficeSection = "overview" | "branches" | "staff" | "settings" | "access" | "approvals" | "compliance" | "audit" | "reports" | "branch-detail" | "content" | "media" | "visual-studio";

const branchNavigation: readonly WorkspaceNavItem[] = [
  { label: "Overview", href: "/branch" },
  { label: "Branch settings", href: "/branch/settings" },
  { label: "Staff directory", href: "/branch/staff" },
  { label: "Internal records", href: "/branch/records" },
  { label: "Media library", href: "/branch/media" },
  { label: "Activity history", href: "/branch/activity" },
  { label: "Compliance status", href: "/branch/compliance" },
];

const officeNavigation: readonly WorkspaceNavItem[] = [
  { label: "Overview", href: "/head-office" },
  { label: "Branch directory", href: "/head-office/branches" },
  { label: "Staff directory", href: "/head-office/staff" },
  { label: "Organisation settings", href: "/head-office/settings" },
  { label: "Roles & permissions", href: "/head-office/access" },
  { label: "Approval workspace", href: "/head-office/approvals" },
  { label: "Compliance review", href: "/head-office/compliance" },
  { label: "Audit history", href: "/head-office/audit" },
  { label: "Reporting", href: "/head-office/reports" },
  { label: "Internal content", href: "/head-office/content" },
  { label: "Media library", href: "/head-office/media" },
  { label: "Visual Studio", href: "/head-office/visual-studio" },
];

interface WorkspacePageProps {
  mode: "branch" | "head-office";
  section: BranchSection | HeadOfficeSection;
  branch?: ManagedBranch;
  branchId?: string;
}

export async function WorkspacePage({ mode, section, branch, branchId }: WorkspacePageProps) {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) redirect(`/sign-in?returnTo=${encodeURIComponent(mode === "branch" ? "/branch" : "/head-office")}`);
  const permissionBySection: Record<string, import("@/features/identity/domain/permissions").PermissionId> = {
    overview: "branch.read", settings: mode === "branch" ? "branch.manage" : "organization.manage", staff: "staff.read", records: "content.read", media: "media.read", activity: "activity.read", compliance: "compliance.read", branches: "branch.read", access: "roles.read", approvals: "compliance.review", audit: "audit.read", reports: "reporting.read", "branch-detail": "branch.read", content: "content.read", "visual-studio": "visual-studio.use",
  };
  const required = permissionBySection[section];
  if (!required || !can(principal, required)) notFound();
  if (mode === "branch" && branchId && !hasHeadOfficeScope(principal) && !principal.branchIds.includes(branchId)) notFound();
  if (mode === "head-office" && !hasHeadOfficeScope(principal)) notFound();
  const source = getManagementDataSource();
  const [organization, allBranches, allActivity] = await Promise.all([
    source.getOrganization(),
    source.listBranches({ includeInactive: true }),
    source.listActivity(),
  ]);
  const branches = mode === "branch" && !hasHeadOfficeScope(principal) ? allBranches.filter((item) => principal.branchIds.includes(item.id)) : allBranches;
  const activity = mode === "branch" && !hasHeadOfficeScope(principal) ? allActivity.filter((event) => event.scope === "branch" && principal.branchIds.includes(event.targetId)) : allActivity;
  const contentSource = getContentMediaDataSource();
  const [content, categories, media] = await Promise.all([
    can(principal,"content.read") ? contentSource.listContent({ ...(mode === "branch" && branchId ? { scope: "branch" as const, branchId } : {}) }) : Promise.resolve([] as readonly InternalContentRecord[]),
    can(principal,"content.read") ? contentSource.listCategories(true) : Promise.resolve([] as readonly ContentCategory[]),
    can(principal,"media.read") ? contentSource.listMedia({ ...(mode === "branch" && branchId ? { scope: "branch" as const, branchId } : {}), includeArchived: true }) : Promise.resolve([] as readonly ManagedMedia[]),
  ]);
  const isBranch = mode === "branch";
  const contextLabel = isBranch
    ? `${branch?.displayName ?? "Branch preview"} · local development record`
    : `${organization.displayName} · local development organisation`;
  const title = isBranch ? "Branch workspace" : "Head office";
  const branchOptions = branches.map(({ id, displayName }) => ({ id, displayName }));
  const activeHref = isBranch
    ? `/branch${section === "overview" ? "" : `/${section}`}`
    : officeHref(section as HeadOfficeSection);
  const navigation = (isBranch ? branchNavigation : officeNavigation).filter((item) => {
    const permissions: Record<string, import("@/features/identity/domain/permissions").PermissionId> = {
      "/branch": "branch.read", "/branch/settings": "branch.manage", "/branch/staff": "staff.read", "/branch/records": "content.read", "/branch/media": "media.read", "/branch/activity": "activity.read", "/branch/compliance": "compliance.read",
      "/head-office": "branch.read", "/head-office/branches": "branch.read", "/head-office/staff": "staff.read", "/head-office/settings": "organization.manage", "/head-office/access": "roles.read", "/head-office/approvals": "compliance.review", "/head-office/compliance": "compliance.read", "/head-office/audit": "audit.read", "/head-office/reports": "reporting.read", "/head-office/content": "content.read", "/head-office/media": "media.read", "/head-office/visual-studio": "visual-studio.use",
    };
    return can(principal, permissions[item.href.split("?")[0]] ?? "branch.read");
  });
  const branchScopedNavigation = isBranch
    ? navigation.map((item) => ({ ...item, href: `${item.href}${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}` }))
    : navigation;
  const branchActivity = branchId ? activity.filter((event) => event.scope === "branch" && event.targetId === branchId) : [];

  return (
    <WorkspaceShell mode={mode} title={title} contextLabel={contextLabel} navigation={branchScopedNavigation} activeHref={activeHref} branchOptions={isBranch ? branchOptions : undefined} selectedBranchId={isBranch ? branchId : undefined}>
      {isBranch
        ? renderBranchSection(section as BranchSection, branch!, branches, branchActivity, branchId!, content, categories, media,can(principal,"compliance.manage"),can(principal,"compliance.review"))
        : renderOfficeSection(section as HeadOfficeSection, organization, branches, activity, branch, content, categories, media,can(principal,"compliance.manage"),can(principal,"compliance.review"))}
    </WorkspaceShell>
  );
}

function renderBranchSection(section: BranchSection, branch: ManagedBranch, branches: readonly ManagedBranch[], activity: readonly LocalAuditEvent[], branchId: string, content: readonly InternalContentRecord[], categories: readonly ContentCategory[], media: readonly ManagedMedia[],canManageCompliance:boolean,canReviewCompliance:boolean) {
  const base = <PageHeading eyebrow="Branch workspace · local preview" title={branch.displayName} />;
  switch (section) {
    case "overview":
      return <>{base}<DevelopmentNotice>This branch and its staff records are local development data. No customer information or production operating data is connected.</DevelopmentNotice><section className="workspace-section" aria-labelledby="branch-overview-heading"><SectionHeading id="branch-overview-heading" title="Branch profile" actionHref={`/branch/settings?branchId=${branchId}`} actionLabel="Edit branch details" /><BranchSummary branch={branch} /></section><section className="workspace-section" aria-labelledby="branch-compliance-heading"><SectionHeading id="branch-compliance-heading" title="Compliance and capability gates" actionHref={`/branch/compliance?branchId=${branchId}`} actionLabel="View status" /><div className="workspace-inline-status"><span className="status-mark status-mark--muted" aria-hidden="true" />Requirements not verified in this local preview</div><p className="workspace-copy">Regulated commercial capabilities remain disabled. Administrative branch status does not change these gates.</p></section></>;
    case "settings":
      return <><PageHeading eyebrow="Branch workspace" title="Branch settings" description="Edit this local placeholder. Saved changes are shared with head office and the customer branch selector." /><DevelopmentNotice>Changes are written only to the local development database and recorded in local activity history.</DevelopmentNotice><BranchForm key={branch.id} initialValue={branch} /></>;
    case "staff":
      return <><PageHeading eyebrow="Branch workspace" title="Assigned staff" description="Staff records assigned to this local branch. Access is checked on the server." /><StaffWorkspace mode="branch" branchId={branchId} branches={[{id:branch.id,displayName:branch.displayName}]} /></>;
    case "records":
      return <><PageHeading eyebrow="Branch workspace" title="Internal records" description="Private draft content associated with this local branch placeholder." /><ContentWorkspace mode="branch" branchId={branchId} branches={branches} initialRecords={content} categories={categories} /></>;
    case "media":
      return <><PageHeading eyebrow="Branch workspace" title="Media library" description="Manage private local images and their provenance." /><MediaWorkspace mode="branch" branchId={branchId} branches={branches} initialMedia={media} /></>;
    case "activity":
      return <><PageHeading eyebrow="Branch workspace" title="Activity history" description="Changes saved to this local branch profile." /><ActivityList events={activity} /></>;
    case "compliance":
      return <><PageHeading eyebrow="Branch workspace" title="Compliance status" description="Internal governance records scoped to this branch." /><ComplianceOverview /><ComplianceWorkspace mode="branch" branchId={branchId} branches={branches} canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
  }
}

function renderOfficeSection(section: HeadOfficeSection, organization: Awaited<ReturnType<ReturnType<typeof getManagementDataSource>["getOrganization"]>>, branches: readonly ManagedBranch[], activity: readonly LocalAuditEvent[], branch: ManagedBranch | undefined, content: readonly InternalContentRecord[], categories: readonly ContentCategory[], media: readonly ManagedMedia[],canManageCompliance:boolean,canReviewCompliance:boolean) {
  switch (section) {
    case "overview":
      return <><PageHeading eyebrow="Management console · local preview" title="Organisation overview" description="One provisional local organisation and four editable development branch placeholders." /><DevelopmentNotice>No operational totals, staff accounts, financial records or approval data are connected.</DevelopmentNotice><section className="workspace-section" aria-labelledby="organisation-details-heading"><SectionHeading id="organisation-details-heading" title="Organisation details" actionHref="/head-office/settings" actionLabel="Edit organisation" /><OrganizationSummary organization={organization} /></section><section className="workspace-section" aria-labelledby="office-branches-heading"><SectionHeading id="office-branches-heading" title="Branch directory" actionHref="/head-office/branches" actionLabel="Open directory" /><BranchDirectory branches={branches} /></section><section className="workspace-section" aria-labelledby="office-activity-heading"><SectionHeading id="office-activity-heading" title="Recent local activity" actionHref="/head-office/audit" actionLabel="View history" /><ActivityList events={activity.slice(0, 5)} /></section></>;
    case "branches":
      return <><PageHeading eyebrow="Head office" title="Branch directory" description="Search and manage the four local development placeholders." /><BranchDirectory branches={branches} /></>;
    case "staff":
      return <><PageHeading eyebrow="Head office" title="Staff directory" description="Local development identities, staff records, branch membership and role assignments." /><DevelopmentNotice>Only information supplied during local development should be entered. This is not an employee system of record.</DevelopmentNotice><StaffWorkspace mode="head-office" branches={branches.map(({id,displayName})=>({id,displayName}))} /></>;
    case "branch-detail":
      return branch ? <><PageHeading eyebrow="Head office · branch detail" title={branch.displayName} description="Editable local branch profile; this is not a verified location." /><DevelopmentNotice>Branch details are local development records. Administrative status does not establish real operating status or legal approval.</DevelopmentNotice><BranchForm key={branch.id} initialValue={branch} /><p className="workspace-backlink"><Link href="/head-office/branches">← Back to branch directory</Link></p></> : <WorkspaceEmptyState title="Branch not found" description="This development branch record does not exist." />;
    case "settings":
      return <><PageHeading eyebrow="Head office" title="Organisation settings" description="Edit the shared provisional organisation profile." /><DevelopmentNotice>These values are local development data. Contact details entered here are not shown on the customer storefront.</DevelopmentNotice><OrganizationForm initialValue={organization} /></>;
    case "access":
      return <><PageHeading eyebrow="Head office" title="Roles and permissions" description="Provisional local roles and server-enforced permission grants." /><DevelopmentNotice>Role definitions are provisional development defaults and do not establish employment policy.</DevelopmentNotice><RoleWorkspace roles={listRoles()} /></>;
    case "approvals":
      return <><PageHeading eyebrow="Head office" title="Approval workspace" description="Internal review decisions for local governance records." /><ComplianceWorkspace mode="head-office" branches={branches} approvalQueue canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
    case "compliance":
      return <><PageHeading eyebrow="Head office" title="Compliance review" description="A searchable register of internal governance records." /><ComplianceOverview /><ComplianceWorkspace mode="head-office" branches={branches} canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
    case "audit":
      return <><PageHeading eyebrow="Head office" title="Audit history" description="Recorded local changes to organisation, branches and governance records." /><ActivityList events={activity} /><ComplianceAuditHistory /></>;
    case "reports":
      return <><PageHeading eyebrow="Head office" title="Reporting" description="A consolidated reporting shell without fabricated metrics." /><WorkspaceEmptyState title="Reporting definitions are not configured" description="No totals or performance figures are displayed because there is no approved source data or metric definition." /></>;
    case "content":
      return <><PageHeading eyebrow="Head office" title="Internal content" description="Manage private organisation and branch drafts. Nothing here is published to the storefront." /><ContentWorkspace mode="head-office" branches={branches} initialRecords={content} categories={categories} /></>;
    case "media":
      return <><PageHeading eyebrow="Head office" title="Media library" description="Review privately stored development images and their branch associations." /><MediaWorkspace mode="head-office" branches={branches} initialMedia={media} /></>;
    case "visual-studio":
      return <><PageHeading eyebrow="Head office" title="Visual Studio" description="Compare original photographs with manually edited or illustrative derivatives." /><DevelopmentNotice>No AI image service is connected. Internal review does not approve public or commercial use.</DevelopmentNotice><MediaWorkspace mode="head-office" branches={branches} initialMedia={media} visualStudio /></>;
  }
}

function BranchSummary({ branch }: { branch: ManagedBranch }) {
  return <dl className="profile-summary"><div><dt>Administrative status</dt><dd>{branch.administrativeStatus === "active" ? "Active in local workspace" : "Inactive in local workspace"}</dd></div><div><dt>Address</dt><dd>{branch.address || "Not configured"}</dd></div><div><dt>Contact</dt><dd>{branch.contactName || branch.contactEmail || branch.contactPhone || "Not configured"}</dd></div><div><dt>Operating hours</dt><dd>{branch.operatingHours.some((day) => day.closed || day.opensAt || day.closesAt) ? "Configured in local record" : "Not configured"}</dd></div></dl>;
}

function OrganizationSummary({ organization }: { organization: Awaited<ReturnType<ReturnType<typeof getManagementDataSource>["getOrganization"]>> }) {
  return <dl className="profile-summary"><div><dt>Display name</dt><dd>{organization.displayName}</dd></div><div><dt>Address</dt><dd>{organization.address || "Not configured"}</dd></div><div><dt>Contact email</dt><dd>{organization.contactEmail || "Not configured"}</dd></div><div><dt>Contact phone</dt><dd>{organization.contactPhone || "Not configured"}</dd></div></dl>;
}

function ComplianceOverview() {
  return <><DevelopmentNotice>No evidence records are configured. This is a status of the local application gates, not a determination about any person, entity or branch.</DevelopmentNotice><div className="compliance-list">{Object.entries(regulatedFeatureLabels).map(([key, label]) => <div className="compliance-list__row" key={key}><span>{label}</span><span className="status-label status-label--disabled">{isRegulatedFeatureEnabled(key as keyof typeof regulatedFeatureLabels) ? "Enabled" : "Disabled"}</span></div>)}</div></>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return <header className="workspace-page-heading"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description ? <p>{description}</p> : null}</header>;
}

function SectionHeading({ id, title, actionHref, actionLabel }: { id: string; title: string; actionHref?: string; actionLabel?: string }) {
  return <div className="workspace-section__heading"><h2 id={id}>{title}</h2>{actionHref && actionLabel ? <Link href={actionHref}>{actionLabel}<span aria-hidden="true">→</span></Link> : null}</div>;
}

function DevelopmentNotice({ children }: { children: React.ReactNode }) {
  return <aside className="workspace-notice" role="note"><span className="workspace-notice__label">Development preview</span><p>{children}</p></aside>;
}

function officeHref(section: HeadOfficeSection): string {
  if (section === "overview") return "/head-office";
  if (section === "branch-detail") return "/head-office/branches";
  return `/head-office/${section}`;
}
