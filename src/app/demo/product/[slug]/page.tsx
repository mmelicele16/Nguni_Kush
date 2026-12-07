import Link from "next/link";
import { notFound } from "next/navigation";
import { formatZar } from "@/lib/money";
import { DEMO_CATEGORY_LABEL, DEMO_PRODUCTS, getDemoProduct } from "@/demo/data";
import AddToBasketButton from "@/demo/components/AddToBasketButton";
import ProductArt from "@/demo/components/ProductArt";
import DemoProductCard from "@/demo/components/DemoProductCard";

export function generateStaticParams() {
  return DEMO_PRODUCTS.map((p) => ({ slug: p.slug }));
}

export default async function DemoProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getDemoProduct(slug);
  if (!product) notFound();

  const related = DEMO_PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id,
  ).slice(0, 3);

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-bone-300">
        <Link href="/demo" className="hover:text-gold-300">Demo menu</Link>
        <span aria-hidden="true"> / </span>
        <span>{DEMO_CATEGORY_LABEL[product.category]}</span>
      </nav>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="aspect-[4/3] overflow-hidden rounded-3xl border border-white/10">
          <ProductArt category={product.category} colors={product.colors} label={product.name} />
        </div>

        <div>
          <p className="text-xs uppercase tracking-widest text-moss-300">
            {DEMO_CATEGORY_LABEL[product.category]}
          </p>
          <h1 className="mt-2 font-display text-4xl text-bone-100">{product.name}</h1>
          {product.tag && (
            <span className="mt-3 inline-block rounded-full border border-moss-500/40 px-3 py-1 text-xs text-moss-300">
              {product.tag}
            </span>
          )}
          <p className="mt-5 text-bone-300">{product.longDescription}</p>

          <p className="mt-6 text-3xl font-semibold text-gold-300">
            {formatZar(product.priceCents)}
          </p>
          <p className="text-sm text-bone-300/70">{product.unit} · demonstration price</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <AddToBasketButton productId={product.id} size="lg" />
            <Link
              href="/demo/basket"
              className="rounded-full border border-bone-300/30 px-8 py-3 text-sm text-bone-100 transition hover:bg-forest-700"
            >
              View basket
            </Link>
          </div>

          <div className="mt-8 rounded-2xl border border-gold-500/30 bg-gold-500/5 p-4 text-sm text-gold-300">
            Fictional sample for presentation only. Not available for purchase, and no availability
            or legal approval is implied.
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-2xl text-bone-100">More in this category</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <DemoProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
