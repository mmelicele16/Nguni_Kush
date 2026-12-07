import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { AccountDialogButton } from "./account-dialog-button";
import { AppIcon } from "./app-icon";
import { DevelopmentWorkspaceSwitcher } from "./development-workspace-switcher";
import { WorkspaceMobileNavigation } from "./workspace-mobile-navigation";
import { BranchContextSelect } from "./branch-context-select";
import type { BranchOption } from "@/features/storefront/domain/models";
import type { WorkspaceMode } from "./workspace-mode-nav";

export interface WorkspaceNavItem {
  readonly label: string;
  readonly href: string;
}

interface WorkspaceShellProps {
  mode: Exclude<WorkspaceMode, "customer">;
  title: string;
  contextLabel: string;
  navigation: readonly WorkspaceNavItem[];
  activeHref: string;
  branchOptions?: readonly BranchOption[];
  selectedBranchId?: string;
  children: React.ReactNode;
}

export function WorkspaceShell({
  mode,
  title,
  contextLabel,
  navigation,
  activeHref,
  branchOptions,
  selectedBranchId,
  children,
}: WorkspaceShellProps) {
  const modeLabel = mode === "branch" ? "Branch workspace" : "Head-office console";
  const iconByLabel: Record<string, "home" | "settings" | "people" | "file" | "image" | "clock" | "shield" | "building" | "key" | "check" | "chart"> = {
    Overview: "home", "Branch settings": "settings", "Staff directory": "people", "Internal records": "file", "Media library": "image", "Activity history": "clock", "Compliance status": "shield", "Branch directory": "building", "Organisation settings": "settings", "Roles & permissions": "key", "Approval workspace": "check", "Compliance review": "shield", "Audit history": "clock", Reporting: "chart", "Internal content": "file", "Product information":"file", "Visual Studio": "image", "Hero carousel":"image", "Test orders":"chart",
  };

  return (
    <div className={`workspace-app workspace-app--${mode}`}>
      <a className="skip-link" href="#workspace-main">Skip to workspace content</a>
      <header className="workspace-topbar">
        <div className="workspace-topbar__brand">
          <BrandMark className="workspace-wordmark" href={mode === "branch" ? "/branch" : "/head-office"} />
          <span className="workspace-topbar__divider" aria-hidden="true" />
          <div>
            <p className="workspace-topbar__kicker">{modeLabel}</p>
            <p className="workspace-topbar__context">{contextLabel}</p>
          </div>
        </div>
        {mode === "branch" && branchOptions && selectedBranchId ? <div className="workspace-topbar__branch-picker"><BranchContextSelect branches={branchOptions} selectedBranchId={selectedBranchId} /></div> : null}
        <div className="workspace-topbar__actions">
          <DevelopmentWorkspaceSwitcher active={mode} />
          <AccountDialogButton mode="management" />
        </div>
      </header>

      <div className="workspace-frame">
        <aside className="workspace-sidebar" aria-label={`${title} navigation`}>
          <div className="workspace-sidebar__heading"><span className="workspace-sidebar__monogram" aria-hidden="true"><AppIcon name={mode === "branch" ? "branch" : "building"} /></span><div><p className="workspace-sidebar__label">{mode === "branch" ? "Branch operations" : "Organisation"}</p><p className="workspace-sidebar__name">{mode === "branch" ? title : "Management console"}</p></div></div>
          <nav aria-label={`${title} sections`}>
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={activeHref === item.href.split("?")[0] ? "page" : undefined}
              >
                <AppIcon name={iconByLabel[item.label] ?? "grid"} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
          <div className="workspace-sidebar__footer"><span className="workspace-sidebar__live-dot" aria-hidden="true" />Local development preview<p>Data and changes stay on this machine.</p></div>
        </aside>

        <main className="workspace-main" id="workspace-main">
          {children}
        </main>
      </div>

      <WorkspaceMobileNavigation navigation={navigation} mode={mode} activeHref={activeHref} />
    </div>
  );
}
