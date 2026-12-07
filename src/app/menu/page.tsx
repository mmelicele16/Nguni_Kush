import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import MemberCatalogue from "@/components/catalogue/MemberCatalogue";
import { getMemberProducts } from "@/data/products";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Member menu", robots: { index: false } };

/**
 * Gated server-side. A guest or unverified user is redirected BEFORE the
 * catalogue is read, so none of it can leak into the response.
 */
export default async function MemberMenuPage() {
  const session = await getSession();
  if (session.access === "guest") redirect("/login");
  if (session.access !== "member") redirect("/account");

  const products = await getMemberProducts();

  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-500">Members only</p>
        <h1 className="mt-3 font-display text-4xl text-bone-100 sm:text-5xl">
          The Member Menu{session.displayName ? `, ${session.displayName}` : ""}
        </h1>
        <p className="mt-3 max-w-2xl text-bone-300">
          Filter by category or effect, and open any product for details. Ordering opens in the next
          release.
        </p>
        <div className="mt-10">
          <MemberCatalogue products={products} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
