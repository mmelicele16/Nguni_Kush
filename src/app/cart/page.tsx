import type { Metadata } from "next";
import { redirect } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { getMemberProducts } from "@/data/products";
import { getSession } from "@/lib/session";
import CartView from "./CartView";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

/**
 * Members only. The catalogue (with prices) is read only after the gate, and
 * the cart itself holds just product IDs + quantities.
 */
export default async function CartPage() {
  const session = await getSession();
  if (session.access === "guest") redirect("/login");
  if (session.access !== "member") redirect("/account");

  const catalogue = await getMemberProducts();

  return (
    <>
      <SiteHeader session={session} />
      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <h1 className="font-display text-4xl text-bone-100">Your cart</h1>
        <div className="mt-8">
          <CartView
            catalogue={catalogue}
            defaultCity={session.deliveryCity ?? ""}
            defaultSuburb={session.deliverySuburb ?? ""}
          />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
