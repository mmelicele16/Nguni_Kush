import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { Suspense } from "react";
import { notFound,redirect } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { getServerPrincipal,getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { can } from "@/features/identity/domain/permissions";
import { BasketWorkspace } from "@/features/local-simulation/components/simulation-client";
type BasketPageProps = { searchParams: Promise<{ branchId?: string | string[] }> };
async function BasketContent({searchParams}: BasketPageProps){await connection();if(!isLocalRuntimeEnabled())notFound();const principal=await getServerPrincipal();if(!principal)redirect(await getLocalSignInRedirect("/basket"));if(!can(principal,"simulation.checkout"))redirect("/sign-in?access=not-assigned");const q=await searchParams;const id=Array.isArray(q.branchId)?q.branchId[0]:q.branchId;const branchId=id&&/^development-branch-0[1-4]$/.test(id)?id:"development-branch-01";return <main className="customer-shell simulation-page"><header><Link href="/merchandise">← Explore</Link><nav><Link href="/merchandise">Explore</Link><Link href="/orders">Test orders</Link><Link href="/account">Account</Link></nav></header><BasketWorkspace branchId={branchId}/></main>;}
export default function BasketPage(props: BasketPageProps){return <Suspense fallback={<main className="customer-shell simulation-page" aria-busy="true"><p role="status">Loading test basket…</p></main>}><BasketContent {...props}/></Suspense>;}
