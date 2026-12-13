import { isLocalRuntimeEnabled } from "@/server/runtime-mode";
import { Suspense } from "react";
import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { connection } from "next/server";
import { getServerPrincipal,getLocalSignInRedirect } from "@/features/identity/server/local-auth";
import { can } from "@/features/identity/domain/permissions";
import { getLocalSimulationDataSource } from "@/server/local-simulation";
import { formatCoins } from "@/features/demo-catalogue/domain/format-coins";
async function OrdersContent(){await connection();if(!isLocalRuntimeEnabled())notFound();const principal=await getServerPrincipal();if(!principal)redirect(await getLocalSignInRedirect("/orders"));if(!can(principal,"simulation.checkout"))redirect("/sign-in?access=not-assigned");const orders=await getLocalSimulationDataSource().listOwnOrders(principal.identityId);return <main className="customer-shell simulation-page"><header><Link href="/merchandise">← Explore</Link><nav><Link href="/basket">Test basket</Link><Link href="/account">Account</Link></nav></header><section className="simulation-panel"><p className="simulation-eyebrow">PRIVATE TO THIS LOCAL ACCOUNT</p><h1>Test order history</h1>{orders.length?<ul className="simulation-orders">{orders.map(o=><li key={o.id}><Link href={`/orders/${o.id}`}><strong>{o.reference}</strong><span>{new Date(o.createdAt).toLocaleString()}</span><span className={`simulation-status simulation-status--${o.paymentOutcome}`}>{o.paymentOutcome}</span><strong>{formatCoins(o.totalZarCents)}</strong></Link></li>)}</ul>:<div className="simulation-empty"><h2>No test orders yet</h2><p>Completed simulations for this account will appear here.</p><Link href="/merchandise">Browse demonstration items</Link></div>}</section></main>;}
export default function OrdersPage(){return <Suspense fallback={<main className="customer-shell simulation-page" aria-busy="true"><p role="status">Loading test orders…</p></main>}><OrdersContent/></Suspense>;}
