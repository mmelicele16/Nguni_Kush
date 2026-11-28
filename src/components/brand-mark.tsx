import Image from "next/image";
import Link from "next/link";

interface BrandMarkProps {
  href: string;
  className: string;
}

/** User-supplied concept artwork, approved for provisional local preview use. */
export function BrandMark({ href, className }: BrandMarkProps) {
  return (
    <Link
      className={className}
      href={href}
      aria-label="Nguni_Kush home · provisional brand artwork"
    >
      <Image
        src="/brand/nguni-kush-logo-provisional.jpeg"
        width={1303}
        height={787}
        alt=""
        loading="eager"
      />
    </Link>
  );
}
