import Link from "next/link";
import { AppIcon } from "./app-icon";
import { getServerPrincipal } from "@/features/identity/server/local-auth";
import { hasHeadOfficeScope } from "@/features/identity/domain/permissions";

export async function DevelopmentWorkspaceSwitcher({ active }: { active: "customer" | "branch" | "head-office" }) {
  if (active === "customer") return null;
  const principal = await getServerPrincipal();
  if (!principal) return <Link className="dev-switcher-signin" href="/sign-in">Staff sign in</Link>;
  return (
    <details className="dev-switcher">
      <summary><span className="dev-switcher__dot" aria-hidden="true" /><span>Local preview</span><span className="dev-switcher__chevron" aria-hidden="true">⌄</span></summary>
      <div className="dev-switcher__panel">
        <p>Development workspaces</p>
        <Link href="/"><AppIcon name="home" />Customer preview</Link>
        <Link href="/workspace"><AppIcon name="grid" />Choose workspace</Link>
        {principal.branchIds.length ? <Link href={`/branch?branchId=${encodeURIComponent(principal.branchIds[0])}`} aria-current={active === "branch" ? "page" : undefined}><AppIcon name="branch" />Assigned branch</Link> : hasHeadOfficeScope(principal) ? <Link href="/branch" aria-current={active === "branch" ? "page" : undefined}><AppIcon name="branch" />Branch workspace</Link> : null}
        {hasHeadOfficeScope(principal) ? <Link href="/head-office" aria-current={active === "head-office" ? "page" : undefined}><AppIcon name="building" />Head office</Link> : null}
        {principal.roleIds.includes("system-administrator") ? <Link href="/admin"><AppIcon name="key" />Administration</Link> : null}
        <small>Local development identity · permissions are checked on the server.</small>
      </div>
    </details>
  );
}
