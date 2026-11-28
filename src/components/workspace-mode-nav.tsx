import Link from "next/link";

export type WorkspaceMode = "customer" | "branch" | "head-office";

const modes: readonly { id: WorkspaceMode; label: string; href: string }[] = [
  { id: "customer", label: "Customer", href: "/" },
  { id: "branch", label: "Branch workspace", href: "/branch" },
  { id: "head-office", label: "Head office", href: "/head-office" },
];

export function WorkspaceModeNav({ active }: { active: WorkspaceMode }) {
  return (
    <nav className="workspace-mode-nav" aria-label="Preview workspaces">
      {modes.map((mode) => (
        <Link
          key={mode.id}
          href={mode.href}
          aria-current={active === mode.id ? "page" : undefined}
        >
          {mode.label}
        </Link>
      ))}
    </nav>
  );
}
