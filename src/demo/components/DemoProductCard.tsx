import Link from "next/link";
import { formatZar } from "@/lib/money";
import { DEMO_CATEGORY_LABEL, type DemoProduct } from "../data";
import AddToBasketButton from "./AddToBasketButton";
import ProductArt from "./ProductArt";

export default function DemoProductCard({ product }: { product: DemoProduct }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-forest-900 transition hover:border-gold-500/40">
      <Link href={`/demo/product/${product.slug}`} className="relative block aspect-[4/3]">
        <ProductArt category={product.category} colors={product.colors} label={product.name} />
        <span className="absolute left-3 top-3 rounded-full bg-forest-950/80 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-gold-300">
          Demo
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-moss-300">
            {DEMO_CATEGORY_LABEL[product.category]}
          </p>
          <h3 className="mt-1 font-display text-lg text-bone-100">{product.name}</h3>
          <p className="mt-1 text-sm text-bone-300">{product.shortDescription}</p>
        </div>

        {product.tag && (
          <span className="w-fit rounded-full border border-moss-500/40 px-2.5 py-0.5 text-xs text-moss-300">
            {product.tag}
          </span>
        )}

        <div className="mt-auto">
          <p className="text-bone-100">
            <span className="font-semibold text-gold-300">{formatZar(product.priceCents)}</span>{" "}
            <span className="text-xs text-bone-300/70">
              {product.unit} · demo price
            </span>
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              href={`/demo/product/${product.slug}`}
              className="flex-1 rounded-full border border-bone-300/30 px-4 py-2 text-center text-xs text-bone-100 transition hover:bg-forest-700"
            >
              View details
            </Link>
            <AddToBasketButton productId={product.id} className="flex-1" />
          </div>
        </div>
      </div>
    </article>
  );
}
