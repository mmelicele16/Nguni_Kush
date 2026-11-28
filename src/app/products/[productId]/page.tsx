import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontProductDetail } from "@/features/storefront/components/storefront-product-detail";
import { loadStorefrontProduct } from "@/server/storefront";
import { BrandMark } from "@/components/brand-mark";

export const metadata: Metadata = {
  title: "Illustrative sample · Nguni_Kush",
  description: "A non-commercial local development preview.",
};

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const product = await loadStorefrontProduct(productId);

  if (!product) {
    notFound();
  }

  return (
    <main className="detail-page" id="main-content">
      <div className="detail-page__topline">
        <BrandMark className="site-wordmark detail-page__brand" href="/" />
        <Link className="detail-page__back" href="/">
          <span aria-hidden="true">←</span> Back to storefront preview
        </Link>
        <span className="detail-page__badge">Image concept · details unverified</span>
      </div>
      <StorefrontProductDetail product={product} />
    </main>
  );
}
