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
import { getServerPrincipal, getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { can, hasHeadOfficeScope } from "@/features/identity/domain/permissions";
import { StaffWorkspace, RoleWorkspace } from "@/features/identity/components/staff-workspace";
import { listRoles } from "@/features/identity/server/staff-service";
import { ComplianceWorkspace } from "@/features/compliance/components/compliance-workspace";
import { ComplianceAuditHistory } from "@/features/compliance/components/compliance-audit-history";
import { getReportingService } from "@/server/reporting";
import { BranchManagementDashboard, HeadOfficeExecutiveDashboard } from "@/features/reporting/components/management-dashboards";
import { ReportingWorkspace } from "@/features/reporting/components/reporting-workspace";
import { AccessAuditHistory } from "@/features/identity/components/access-audit-history";
import { ProductInformationWorkspace } from "@/features/product-information/components/product-information-workspace";
import { InventoryWorkspace } from "@/features/inventory/components/inventory-workspace";
import { HeroCarouselWorkspace } from "@/features/hero-carousel/components/hero-carousel-workspace";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { DeliveryManagementWorkspace, PaymentReviewWorkspace } from "@/features/local-simulation/components/simulation-client";
import { formatCoins } from "@/features/demo-catalogue/domain/format-coins";

type BranchSection = "overview" | "settings" | "staff" | "records" | "media" | "activity" | "compliance" | "product-information" | "inventory";
type HeadOfficeSection = "overview" | "attention" | "branches" | "staff" | "settings" | "access" | "approvals" | "compliance" | "audit" | "reports" | "branch-detail" | "content" | "media" | "visual-studio" | "products" | "inventory" | "hero-carousel" | "simulation-orders" | "simulation-payments" | "simulation-deliveries";

const branchNavigation: readonly WorkspaceNavItem[] = [
  { label: "Overview", href: "/branch" },
  { label: "Branch settings", href: "/branch/settings" },
  { label: "Staff directory", href: "/branch/staff" },
  { label: "Internal records", href: "/branch/records" },
  { label: "Media library", href: "/branch/media" },
  { label: "Activity history", href: "/branch/activity" },
  { label: "Compliance status", href: "/branch/compliance" },
  { label: "Product information", href: "/branch/product-information" },
  { label: "Inventory preview", href: "/branch/inventory" },
];

const officeNavigation: readonly WorkspaceNavItem[] = [
  { label: "Overview", href: "/head-office" },
  { label: "Management attention", href: "/head-office/attention" },
  { label: "Branch directory", href: "/head-office/branches" },
  { label: "Staff directory", href: "/head-office/staff" },
  { label: "Organisation settings", href: "/head-office/settings" },
  { label: "Roles & permissions", href: "/head-office/access" },
  { label: "Approval workspace", href: "/head-office/approvals" },
  { label: "Compliance review", href: "/head-office/compliance" },
  { label: "Audit history", href: "/head-office/audit" },
  { label: "Reporting", href: "/head-office/reports" },
  { label: "Internal content", href: "/head-office/content" },
  { label: "Product information", href: "/head-office/products" },
  { label: "Inventory preview", href: "/head-office/inventory" },
  { label: "Media library", href: "/head-office/media" },
  { label: "Visual Studio", href: "/head-office/visual-studio" },
  { label: "Hero carousel", href: "/head-office/hero-carousel" },
  { label: "Test orders", href: "/head-office/simulation-orders" },
  { label: "Test payments", href: "/head-office/simulation-payments" },
  { label: "Test deliveries", href: "/head-office/simulation-deliveries" },
];

interface WorkspacePageProps {
  mode: "branch" | "head-office";
  section: BranchSection | HeadOfficeSection;
  branch?: ManagedBranch;
  branchId?: string;
  reportSearch?: string;
}

export async function WorkspacePage({ mode, section, branch, branchId, reportSearch }: WorkspacePageProps) {
  await connection();
  const principal = await getServerPrincipal();
  if (!principal) redirect(await getLocalSignInRedirect(mode === "branch" ? "/branch" : "/head-office"));
  const permissionBySection: Record<string, import("@/features/identity/domain/permissions").PermissionId> = {
    overview: mode === "branch" ? "branch.read" : "reporting.read", attention: "reporting.read", settings: mode === "branch" ? "branch.manage" : "organization.manage", staff: "staff.read", records: "content.read", media: "media.read", activity: "activity.read", compliance: "compliance.read", branches: "branch.read", access: "roles.read", approvals: "compliance.review", audit: "audit.read", reports: "reporting.read", "branch-detail": "branch.read", content: "content.read", "visual-studio": "visual-studio.use", products: "product-information.read", "product-information": "product-information.read", inventory: "inventory.read", "hero-carousel": "hero-carousel.read", "simulation-orders": "simulation.orders.read", "simulation-payments": "simulation.orders.read", "simulation-deliveries": "simulation.orders.read",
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
    can(principal,"content.read") ? await contentSource.listContent({ ...(mode === "branch" && branchId ? { scope: "branch" as const, branchId } : {}) }) : await Promise.resolve([] as readonly InternalContentRecord[]),
    can(principal,"content.read") ? await contentSource.listCategories(true) : await Promise.resolve([] as readonly ContentCategory[]),
    can(principal,"media.read") ? await contentSource.listMedia({ ...(mode === "branch" && branchId ? { scope: "branch" as const, branchId } : {}), includeArchived: true }) : await Promise.resolve([] as readonly ManagedMedia[]),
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
      "/branch": "branch.read", "/branch/settings": "branch.manage", "/branch/staff": "staff.read", "/branch/records": "content.read", "/branch/media": "media.read", "/branch/activity": "activity.read", "/branch/compliance": "compliance.read", "/branch/product-information": "product-information.read",
      "/head-office": "reporting.read", "/head-office/attention": "reporting.read", "/head-office/branches": "branch.read", "/head-office/staff": "staff.read", "/head-office/settings": "organization.manage", "/head-office/access": "roles.read", "/head-office/approvals": "compliance.review", "/head-office/compliance": "compliance.read", "/head-office/audit": "audit.read", "/head-office/reports": "reporting.read", "/head-office/content": "content.read", "/head-office/products": "product-information.read", "/head-office/inventory": "inventory.read", "/head-office/media": "media.read", "/head-office/visual-studio": "visual-studio.use", "/head-office/hero-carousel": "hero-carousel.read", "/head-office/simulation-orders": "simulation.orders.read", "/head-office/simulation-payments": "simulation.orders.read", "/head-office/simulation-deliveries": "simulation.orders.read",
      "/branch/inventory": "inventory.read",
    };
    return can(principal, permissions[item.href.split("?")[0]] ?? "branch.read");
  });
  const branchScopedNavigation = isBranch
    ? navigation.map((item) => ({ ...item, href: `${item.href}${branchId ? `?branchId=${encodeURIComponent(branchId)}` : ""}` }))
    : navigation;
  const branchActivity = branchId ? activity.filter((event) => event.scope === "branch" && event.targetId === branchId) : [];
  const branchDashboard = mode === "branch" && section === "overview" ? (await getReportingService().branch(principal, branchId!) ?? undefined) : undefined;
  const headOfficeDashboard = mode === "head-office" && (section === "overview" || section === "attention") ? await getReportingService().headOffice(principal) : undefined;

  return (
    <WorkspaceShell mode={mode} title={title} contextLabel={contextLabel} navigation={branchScopedNavigation} activeHref={activeHref} branchOptions={isBranch ? branchOptions : undefined} selectedBranchId={isBranch ? branchId : undefined}>
      {isBranch
        ? renderBranchSection(section as BranchSection, branch!, branches, branchActivity, branchId!, content, categories, media,can(principal,"compliance.manage"),can(principal,"compliance.review"),branchDashboard,can(principal,"branch.manage"),can(principal,"staff.read"),can(principal,"staff.manage"),can(principal,"content.read"),can(principal,"content.manage"),can(principal,"media.read"),can(principal,"media.manage"),can(principal,"compliance.read"),can(principal,"notification.read"),can(principal,"inventory.manage"))
        : await renderOfficeSection(section as HeadOfficeSection, organization, branches, activity, branch, content, categories, media,can(principal,"compliance.manage"),can(principal,"compliance.review"),headOfficeDashboard,reportSearch,can(principal,"organization.read"),can(principal,"product-information.manage"),can(principal,"product-information.review"), can(principal,"inventory.manage"),can(principal,"hero-carousel.manage"),can(principal,"hero-carousel.review"),can(principal,"hero-carousel.publish"),can(principal,"simulation.payments.review"),can(principal,"simulation.delivery.manage"))}
    </WorkspaceShell>
  );
}

function renderBranchSection(section: BranchSection, branch: ManagedBranch, branches: readonly ManagedBranch[], activity: readonly LocalAuditEvent[], branchId: string, content: readonly InternalContentRecord[], categories: readonly ContentCategory[], media: readonly ManagedMedia[],canManageCompliance:boolean,canReviewCompliance:boolean,dashboard?: import("@/features/reporting/domain/models").BranchDashboardData,canManageBranch=false,canReadStaff=false,canManageStaff=false,canReadContent=false,canManageContent=false,canReadMedia=false,canManageMedia=false,canReadCompliance=false,canReadNotifications=false,canManageInventory=false) {
  switch (section) {
    case "overview":
      return dashboard ? <BranchManagementDashboard data={dashboard} branch={branch} canManageBranch={canManageBranch} canReadStaff={canReadStaff} canManageStaff={canManageStaff} canReadContent={canReadContent} canManageContent={canManageContent} canReadMedia={canReadMedia} canManageMedia={canManageMedia} canReadCompliance={canReadCompliance} canReadNotifications={canReadNotifications} /> : <WorkspaceEmptyState title="Branch summary unavailable" description="The authorized branch summary could not be loaded." />;
    case "settings":
      return <><PageHeading eyebrow="Branch workspace" title="Branch settings" description="Edit this local placeholder. Saved changes are shared with head office and the customer branch selector." /><DevelopmentNotice>Changes are written only to the local development database and recorded in local activity history.</DevelopmentNotice><BranchForm key={branch.id} initialValue={branch} /></>;
    case "staff":
      return <><PageHeading eyebrow="Branch workspace" title="Assigned staff" description="Staff records assigned to this local branch. Access is checked on the server." /><StaffWorkspace mode="branch" branchId={branchId} branches={[{id:branch.id,displayName:branch.displayName}]} /></>;
    case "records":
      return <><PageHeading eyebrow="Branch workspace" title="Internal records" description="Private draft content associated with this local branch placeholder." /><ContentWorkspace mode="branch" branchId={branchId} branches={branches} initialRecords={content} categories={categories} /></>;
    case "product-information":
      return <ProductInformationWorkspace branchId={branchId} canManage={false} canReview={false} />;
    case "inventory":
      return <><PageHeading eyebrow="Branch workspace" title="Inventory preview" description="Manage local neutral merchandise fixtures for testing inventory controls." /><InventoryWorkspace branches={[{id:branch.id,displayName:branch.displayName}]} initialBranchId={branchId} canManage={canManageInventory} /></>;
    case "media":
      return <><PageHeading eyebrow="Branch workspace" title="Media library" description="Manage private local images and their provenance." /><MediaWorkspace mode="branch" branchId={branchId} branches={branches} initialMedia={media} /></>;
    case "activity":
      return <><PageHeading eyebrow="Branch workspace" title="Activity history" description="Changes saved to this local branch profile." /><ActivityList events={activity} /></>;
    case "compliance":
      return <><PageHeading eyebrow="Branch workspace" title="Compliance status" description="Internal governance records scoped to this branch." /><ComplianceOverview /><ComplianceWorkspace mode="branch" branchId={branchId} branches={branches} canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
  }
}

async function renderOfficeSection(section: HeadOfficeSection, organization: Awaited<ReturnType<ReturnType<typeof getManagementDataSource>["getOrganization"]>>, branches: readonly ManagedBranch[], activity: readonly LocalAuditEvent[], branch: ManagedBranch | undefined, content: readonly InternalContentRecord[], categories: readonly ContentCategory[], media: readonly ManagedMedia[],canManageCompliance:boolean,canReviewCompliance:boolean,dashboard?: import("@/features/reporting/domain/models").HeadOfficeDashboardData,reportSearch="",canReadOrganization=false,canManageProductInformation=false,canReviewProductInformation=false,canManageInventory=false,canManageHeroCarousel=false,canReviewHeroCarousel=false,canPublishHeroCarousel=false,canReviewSimulationPayments=false,canManageSimulationDeliveries=false) {
  switch (section) {
    case "overview":
      return dashboard ? <HeadOfficeExecutiveDashboard data={dashboard} organizationName={organization.displayName} organization={<OrganizationSummary organization={organization} />} canReadOrganization={canReadOrganization} /> : <WorkspaceEmptyState title="Organisation summary unavailable" description="The authorized organisation summary could not be loaded." />;
    case "attention":
      return <><PageHeading eyebrow="Head office" title="Management attention" description="Records and dates that may need a management action, based on local data." />{dashboard?.attention.length?<ul className="intelligence-attention">{dashboard.attention.map(item=><li key={item.id}><Link href={item.href}><strong>{item.label}</strong><span>{item.detail}</span></Link></li>)}</ul>:<WorkspaceEmptyState title="No items require attention" description="No review assignments, change requests, upcoming internal dates, incomplete branch details, unreviewed media or unread notices were found in the current local records." />}</>;
    case "branches":
      return <><PageHeading eyebrow="Head office" title="Branch directory" description="Search and manage the four local development placeholders." /><BranchDirectory branches={branches} /></>;
    case "staff":
      return <><PageHeading eyebrow="Head office" title="Staff directory" description="Local development identities, staff records, branch membership and role assignments." /><DevelopmentNotice>Only information supplied during local development should be entered. This is not an employee system of record.</DevelopmentNotice><StaffWorkspace mode="head-office" branches={branches.map(({id,displayName})=>({id,displayName}))} /></>;
    case "branch-detail":
      return branch ? <><PageHeading eyebrow="Head office · branch detail" title={branch.displayName} description="Editable local branch profile; this is not a verified location." /><DevelopmentNotice>Branch details are local development records. Administrative status does not establish real operating status or legal approval.</DevelopmentNotice><BranchForm key={branch.id} initialValue={branch} /><p className="workspace-backlink"><Link href="/head-office/branches">← Back to branch directory</Link></p></> : <WorkspaceEmptyState title="Branch not found" description="This development branch record does not exist." />;
    case "settings":
      return <><PageHeading eyebrow="Head office" title="Organisation settings" description="Edit the shared provisional organisation profile." /><DevelopmentNotice>These values are local development data. Contact details entered here are not shown on the customer storefront.</DevelopmentNotice><OrganizationForm initialValue={organization} /></>;
    case "access":
      return <><PageHeading eyebrow="Head office" title="Roles and permissions" description="Provisional local roles and server-enforced permission grants." /><DevelopmentNotice>Role definitions are provisional development defaults and do not establish employment policy.</DevelopmentNotice><RoleWorkspace roles={await listRoles()} /></>;
    case "approvals":
      return <><PageHeading eyebrow="Head office" title="Approval workspace" description="Internal review decisions for local governance records." /><ComplianceWorkspace mode="head-office" branches={branches} approvalQueue canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
    case "compliance":
      return <><PageHeading eyebrow="Head office" title="Compliance review" description="A searchable register of internal governance records." /><ComplianceOverview /><ComplianceWorkspace mode="head-office" branches={branches} canManage={canManageCompliance} canReview={canReviewCompliance} /></>;
    case "audit":
      return <><PageHeading eyebrow="Head office" title="Audit history" description="Recorded local changes to organisation, branches, access and governance records." /><ActivityList events={activity} /><AccessAuditHistory /><ComplianceAuditHistory /></>;
    case "reports":
      return <><PageHeading eyebrow="Head office" title="Reporting" description="Administration and governance reports from persisted local records." /><ReportingWorkspace branches={branches.map(({id,displayName})=>({id,displayName}))} initialSearch={reportSearch} /></>;
    case "content":
      return <><PageHeading eyebrow="Head office" title="Internal content" description="Manage private organisation and branch drafts. Nothing here is published to the storefront." /><ContentWorkspace mode="head-office" branches={branches} initialRecords={content} categories={categories} /></>;
    case "products":
      return <ProductInformationWorkspace canManage={canManageProductInformation} canReview={canReviewProductInformation} />;
    case "inventory":
      return <><PageHeading eyebrow="Head office" title="Inventory preview" description="Consolidated local inventory visibility across development branches." /><InventoryWorkspace branches={branches.map(({id,displayName})=>({id,displayName}))} headOffice canManage={canManageInventory} /></>;
    case "media":
      return <><PageHeading eyebrow="Head office" title="Media library" description="Review privately stored development images and their branch associations." /><MediaWorkspace mode="head-office" branches={branches} initialMedia={media} /></>;
    case "visual-studio":
      return <><PageHeading eyebrow="Head office" title="Visual Studio" description="Compare original photographs with manually edited or illustrative derivatives." /><DevelopmentNotice>No AI image service is connected. Internal review does not approve public or commercial use.</DevelopmentNotice><MediaWorkspace mode="head-office" branches={branches} initialMedia={media} visualStudio /></>;
    case "hero-carousel":
      return <><PageHeading eyebrow="Head office · customer presentation" title="Hero carousel" description="Manage neutral informational slides through internal review and a separate public-display authorization." /><DevelopmentNotice>Seeded slides are local illustrations, disabled, and unpublished. Public display is separate from internal review; commercial promotion stays disabled.</DevelopmentNotice><HeroCarouselWorkspace canManage={canManageHeroCarousel} canReview={canReviewHeroCarousel} canPublish={canPublishHeroCarousel} /></>;
    case "simulation-deliveries":
      return <><PageHeading eyebrow="Head office · local simulation" title="Simulated deliveries" description="Move paid test orders through a pretend delivery or collection journey." /><DevelopmentNotice>Simulation only. No courier, address, dispatch, stock movement or fulfilment record exists. Each step only changes a status so the customer timeline can be demonstrated. Fulfilment remains disabled.</DevelopmentNotice><section className="simulation-management"><DeliveryManagementWorkspace canManage={canManageSimulationDeliveries} /></section></>;
    case "simulation-payments":
      return <><PageHeading eyebrow="Head office · local simulation" title="Simulated payment review" description="Check synthetic proof of payment on manual-EFT test orders." /><DevelopmentNotice>Simulation only. Bank details shown to testers are placeholders, proofs must be synthetic, and a decision here does not capture funds, accept an order, move stock or start fulfilment. Payment processing remains disabled.</DevelopmentNotice><section className="simulation-management"><PaymentReviewWorkspace canReview={canReviewSimulationPayments} /></section></>;
    case "simulation-orders": {
      const orders = await getLocalSimulationDataSource().listManagementOrders();
      return <><PageHeading eyebrow="Head office · local simulation" title="Test order inspection" description={`${orders.length} persisted synthetic test ${orders.length === 1 ? "order" : "orders"}.`} /><DevelopmentNotice>These records are isolated from business orders and payments. No money moved, inventory changed, or fulfilment was initiated.</DevelopmentNotice><section className="simulation-management">{orders.length ? <div className="simulation-table-wrap"><table><thead><tr><th>Reference / time</th><th>Customer test identity</th><th>Branch placeholder</th><th>Outcome</th><th>Items</th><th>Total</th></tr></thead><tbody>{orders.map((order) => <tr key={order.id}><td><strong>{order.reference}</strong><small>{new Date(order.createdAt).toLocaleString()}</small></td><td>{order.customerLabel}<small>{order.customerEmail}</small></td><td>{order.branchId.replace("development-branch-", "Placeholder ")}</td><td><span className={`simulation-status simulation-status--${order.paymentOutcome}`}>{order.paymentOutcome}</span></td><td>{order.lines.map((line) => <span key={line.productId} className="simulation-table-item">{line.name} × {line.quantity}</span>)}</td><td>{formatCoins(order.totalZarCents)}</td></tr>)}</tbody></table></div> : <p className="simulation-empty">No local test orders have been recorded.</p>}</section></>;
    }
  }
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

function DevelopmentNotice({ children }: { children: React.ReactNode }) {
  return <aside className="workspace-notice" role="note"><span className="workspace-notice__label">Development preview</span><p>{children}</p></aside>;
}

function officeHref(section: HeadOfficeSection): string {
  if (section === "overview") return "/head-office";
  if (section === "branch-detail") return "/head-office/branches";
  return `/head-office/${section}`;
}
