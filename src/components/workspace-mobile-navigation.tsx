"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { AppIcon } from "./app-icon";
import type { WorkspaceNavItem } from "./workspace-shell";

const iconByLabel: Record<string, "home" | "grid" | "settings" | "building"> = {
  Overview: "home",
  "Branch directory": "building",
  "Branch settings": "settings",
  "Organisation settings": "settings",
  "Hero carousel": "grid",
};

export function WorkspaceMobileNavigation({ navigation, mode, activeHref }: {
  navigation: readonly WorkspaceNavItem[];
  mode: "branch" | "head-office";
  activeHref: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialogRef.current?.close();
  }, [activeHref]);
  const mainItems = mode === "branch"
    ? [navigation.find((item) => item.href.split("?")[0] === "/branch"), navigation.find((item) => item.href.split("?")[0] === "/branch/settings")]
    : [navigation.find((item) => item.href.split("?")[0] === "/head-office"), navigation.find((item) => item.href.split("?")[0] === "/head-office/branches")];
  const items = mainItems.filter((item): item is WorkspaceNavItem => Boolean(item));

  return <>
    <nav className="workspace-mobile-tabs" aria-label={`${mode} workspace shortcuts`}>
      {items.map((item) => <Link key={item.label} href={item.href} aria-current={activeHref === item.href.split("?")[0] ? "page" : undefined}><AppIcon name={iconByLabel[item.label] ?? "grid"} /><span>{item.label === "Branch settings" ? "Settings" : item.label === "Branch directory" ? "Branches" : item.label}</span></Link>)}
      <button type="button" onClick={() => dialogRef.current?.showModal()}><AppIcon name="grid" /><span>All sections</span></button>
    </nav>
    <dialog className="workspace-drawer" ref={dialogRef} aria-labelledby="workspace-drawer-title" onClick={(event) => { if (event.target === dialogRef.current) dialogRef.current.close(); }}>
      <div className="workspace-drawer__header"><div><p className="eyebrow">{mode === "branch" ? "Branch workspace" : "Head office"}</p><h2 id="workspace-drawer-title">All sections</h2></div><button className="icon-button" type="button" aria-label="Close navigation" onClick={() => dialogRef.current?.close()}><AppIcon name="close" /></button></div>
      <nav aria-label="Workspace sections">{navigation.map((item) => <Link key={item.href} href={item.href} aria-current={activeHref === item.href.split("?")[0] ? "page" : undefined} onNavigate={() => dialogRef.current?.close()}><AppIcon name={iconByLabel[item.label] ?? (mode === "branch" ? "grid" : "shield")} /><span>{item.label}</span><AppIcon name="arrow" /></Link>)}</nav>
      <p className="workspace-drawer__note">Preview navigation does not grant access or change permissions.</p>
    </dialog>
  </>;
}
