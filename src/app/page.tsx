import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductPreviewCard from "@/components/ProductPreviewCard";
import MemberLockBanner from "@/components/MemberLockBanner";
import { getPublicProducts } from "@/data/products";
import { getSession } from "@/lib/session";
import { FREE_SHIPPING_THRESHOLD_CENTS, formatZar } from "@/lib/money";

const STEPS = [
  {
    n: "01",
    title: "Create your profile",
    body: "Tell us who you are and where we deliver. Takes about three minutes.",
  },
  {
    n: "02",
    title: "Verify your ID",
    body: "Upload a copy of your ID. Our team reviews it manually to confirm you are 18+.",
  },
  {
    n: "03",
    title: "Unlock the menu",
    body: "Once approved, the full catalogue, pricing and ordering open up to you.",
  },
];

const FAQ = [
  {
    q: "Why is membership required?",
    a: "Parts of our range are restricted to verified adults. A private membership lets us confirm age and identity before anyone sees pricing or places an order.",
  },
  {
    q: "What happens to my ID document?",
    a: "It is stored privately, only reviewed by authorised staff for verification, and deleted after the retention period set out in our POPIA-aligned privacy policy.",
  },
  {
    q: "How long does verification take?",
    a: "Usually within one business day. You will be notified by email once your status changes from pending to active.",
  },
  {
    q: "Where do you deliver?",
    a: "Nationwide. Members in Johannesburg, Pretoria, Cape Town and Durban can choose Same-Day Express (60–90 minutes). Everywhere else is Standard Courier (1–3 days), free on orders over " +
      formatZar(FREE_SHIPPING_THRESHOLD_CENTS).replace(",00", "") +
      ".",
  },
  {
    q: "How do I pay?",
    a: "Instant EFT or manual bank transfer with proof of payment. Card payments are coming soon.",
  },
];

export default async function HomePage() {
  const [session, products] = await Promise.all([getSession(), getPublicProducts()]);

  return (
    <>
      <SiteHeader session={session} />

      <main>
        {/* Hero */}
        <section className="relative isolate overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,_var(--color-forest-700)_0%,_var(--color-forest-950)_65%)]"
          />
          <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-32">
            <p className="text-xs uppercase tracking-[0.35em] text-gold-500">
              Private collective · South Africa · 18+
            </p>
            <h1 className="mx-auto mt-6 max-w-3xl font-display text-5xl leading-tight text-bone-100 sm:text-7xl">
              Rooted in the land.
              <br />
              <span className="text-gold-300">Reserved for members.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-bone-300">
              A members-only botanical wellness and lifestyle collective. Considered products,
              discreet delivery, and a community that takes care seriously.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/join"
                className="rounded-full bg-gold-500 px-8 py-3.5 text-sm font-semibold text-forest-950 transition hover:bg-gold-300"
              >
                Join Free
              </Link>
              <Link
                href="#preview"
                className="rounded-full border border-bone-300/30 px-8 py-3.5 text-sm text-bone-100 transition hover:bg-forest-800"
              >
                Browse the public shelf
              </Link>
            </div>

            <dl className="mx-auto mt-16 grid max-w-2xl grid-cols-3 gap-4 text-center">
              {[
                ["60–90 min", "Same-day metro delivery"],
                ["1–3 days", "Nationwide courier"],
                [`R${FREE_SHIPPING_THRESHOLD_CENTS / 100}+`, "Free shipping"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="font-display text-xl text-gold-300 sm:text-2xl">{k}</dt>
                  <dd className="mt-1 text-xs text-bone-300">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Brand story */}
        <section id="story" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Our story</p>
              <h2 className="mt-3 font-display text-4xl text-bone-100">
                Plant wisdom, handled with care.
              </h2>
              <div className="mt-5 space-y-4 text-bone-300">
                <p>
                  Nguni Kush began as a small circle of friends who wanted honest, well-sourced
                  botanicals and none of the noise. The name nods to the Nguni people&apos;s
                  long relationship with plants and the land.
                </p>
                <p>
                  Today we keep that spirit: a private collective, a short and thoughtful range,
                  and education first. We would rather you understand what you are using than
                  simply buy it.
                </p>
              </div>
            </div>
            <div
              aria-hidden="true"
              className="aspect-[4/3] rounded-3xl border border-white/10 bg-gradient-to-br from-forest-700 via-forest-800 to-forest-900"
            />
          </div>
        </section>

        {/* Public shelf */}
        <section id="preview" className="scroll-mt-24 bg-forest-900/60 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Public shelf</p>
                <h2 className="mt-3 font-display text-4xl text-bone-100">
                  Teas, ceramics &amp; accessories
                </h2>
              </div>
              <p className="max-w-sm text-sm text-bone-300">
                A taste of what we stock. Pricing and the full catalogue are for members.
              </p>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p) => (
                <ProductPreviewCard key={p.id} product={p} session={session} />
              ))}
            </div>

            {session.access !== "member" && (
              <div className="mt-14">
                <MemberLockBanner />
              </div>
            )}
          </div>
        </section>

        {/* How membership works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-6">
          <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Membership</p>
          <h2 className="mt-3 font-display text-4xl text-bone-100">Three steps to the menu</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl border border-white/10 bg-forest-900 p-6">
                <span className="font-display text-3xl text-gold-500">{s.n}</span>
                <h3 className="mt-3 text-lg font-semibold text-bone-100">{s.title}</h3>
                <p className="mt-2 text-sm text-bone-300">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Education / FAQ */}
        <section id="faq" className="scroll-mt-24 bg-forest-900/60 py-20">
          <div className="mx-auto max-w-3xl px-4 sm:px-6">
            <p className="text-xs uppercase tracking-[0.25em] text-gold-500">Good to know</p>
            <h2 className="mt-3 font-display text-4xl text-bone-100">Frequently asked</h2>
            <div className="mt-8 divide-y divide-white/10 rounded-2xl border border-white/10 bg-forest-900">
              {FAQ.map((item) => (
                <details key={item.q} className="group p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-bone-100">
                    <span className="font-medium">{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="text-gold-500 transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-bone-300">{item.a}</p>
                </details>
              ))}
            </div>
            <p className="mt-6 text-center text-sm text-bone-300">
              Educational articles are on the way.
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
