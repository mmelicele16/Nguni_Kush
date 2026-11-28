import Image from "next/image";
import type { StorefrontProduct } from "../domain/models";

interface StorefrontProductDetailProps {
  product: StorefrontProduct;
  headingId?: string;
}

export function StorefrontProductDetail({
  product,
  headingId = `product-detail-${product.id}`,
}: StorefrontProductDetailProps) {
  return (
    <article className="detail-card">
      <div className="detail-card__art">
        <Image
          className="detail-card__image"
          src={product.image.src}
          alt={product.image.alt}
          fill
          sizes="(max-width: 864px) 100vw, 45vw"
        />
        <span className="detail-card__art-label">{product.image.disclosure}</span>
      </div>

      <div className="detail-card__content">
        <p className="eyebrow">{product.categoryLabel} · placeholder category</p>
        <h1 id={headingId}>{product.name}</h1>
        <p className="detail-card__intro">{product.description}</p>
        <div className="detail-card__notice" role="note">
          <p className="eyebrow">Preview content only</p>
          <p>
            Client-approved product information has not been supplied. The image is
            supplied for local interface review. This sample includes no price,
            availability, product claims, purchase, payment, order acceptance,
            delivery or collection capability.
          </p>
        </div>
        <p className="detail-card__status">
          This local development page is non-commercial and not operational.
        </p>
      </div>
    </article>
  );
}
