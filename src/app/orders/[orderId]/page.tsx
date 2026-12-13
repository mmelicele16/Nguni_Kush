import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { Suspense } from "react";
import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerPrincipal,getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { can } from "@/features/identity/domain/permissions";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { OrderConfirmation } from "@/features/local-simulation/components/simulation-client";
type OrderPageProps={params:Promise<{orderId:string}>};
async function OrderContent({params}:OrderPageProps){await connection();if(!isLocalRuntimeEnabled())notFound();const principal=await getServerPrincipal();if(!principal)redirect(await getLocalSignInRedirect("/orders"));if(!can(principal,"simulation.checkout"))notFound();const {orderId}=await params;const order=await getLocalSimulationDataSource().getOwnOrder(principal.identityId,orderId);if(!order)notFound();return <main className="customer-shell simulation-page"><header><Link href="/orders">← Test order history</Link><Link href="/merchandise">Explore</Link></header><OrderConfirmation order={order}/></main>;}
export default function OrderPage(props:OrderPageProps){return <Suspense fallback={<main className="customer-shell simulation-page" aria-busy="true"><p role="status">Loading test order…</p></main>}><OrderContent {...props}/></Suspense>;}
