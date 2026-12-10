import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { Suspense } from "react";
import { notFound,redirect } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { getServerPrincipal,getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { can } from "@/features/identity/domain/permissions";
import { CheckoutWorkspace } from "@/features/local-simulation/components/simulation-client";
type CheckoutPageProps = { searchParams: Promise<{ branchId?: string | string[] }> };
async function CheckoutContent({searchParams}: CheckoutPageProps){await connection();if(!isLocalRuntimeEnabled())notFound();const principal=await getServerPrincipal();if(!principal)redirect(await getLocalSignInRedirect("/checkout"));if(!can(principal,"simulation.checkout"))redirect("/sign-in?access=not-assigned");const q=await searchParams;const id=Array.isArray(q.branchId)?q.branchId[0]:q.branchId;const branchId=id&&/^development-branch-0[1-4]$/.test(id)?id:"development-branch-01";return <main className="customer-shell simulation-page"><header><Link href={`/basket?branchId=${branchId}`}>← Test basket</Link><Link href="/orders">Test order history</Link></header><CheckoutWorkspace branchId={branchId}/></main>;}
export default function CheckoutPage(props: CheckoutPageProps){return <Suspense fallback={<main className="customer-shell simulation-page" aria-busy="true"><p role="status">Loading simulated checkout…</p></main>}><CheckoutContent {...props}/></Suspense>;}
