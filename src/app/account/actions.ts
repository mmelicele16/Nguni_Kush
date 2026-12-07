"use server";

import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { MOCK_AUTH_ALLOWED } from "@/lib/config";
import { mockDevApproveSelf } from "@/lib/auth/mock";

export async function signOutAction(): Promise<void> {
  await auth.signOut();
  redirect("/");
}

/** DEV ONLY (mock mode, non-production): approve yourself to preview the member view. */
export async function devApproveAction(): Promise<void> {
  if (!MOCK_AUTH_ALLOWED) redirect("/account");
  await mockDevApproveSelf();
  redirect("/menu");
}
