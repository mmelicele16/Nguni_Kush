import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { AppIcon } from "@/components/app-icon";

export interface PublicInformationPageProps {
  eyebrow: string;
  title: string;
  children: ReactNode;
}

export function PublicInformationPage({ eyebrow, title, children }: PublicInformationPageProps) {
  return (
    <div className="storefront-shell public-info-shell customer-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="customer-topbar customer-topbar--info"><div className="customer-topbar__inner"><BrandMark className="site-wordmark" href="/" /><nav className="customer-primary-nav" aria-label="Customer navigation"><Link href="/">Home</Link><Link href="/#explore">Explore</Link><Link href="/branches">Branches</Link><Link href="/account">Account</Link></nav><Link className="customer-signin-entry" href="/sign-in">Sign in</Link></div></header>
      <main className="public-info-main" id="main-content"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><div className="public-info-content">{children}</div><p className="public-info-disclosure">Local development preview · informational content is not a commercial offer.</p></main>
      <footer className="public-info-footer"><Link href="/about">About</Link><Link href="/branches">Branches</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/accessibility">Accessibility</Link><Link href="/faq">FAQ</Link></footer>
      <nav className="customer-mobile-tabs public-info-tabs" aria-label="Customer navigation"><Link href="/"><AppIcon name="home" /><span>Home</span></Link><Link href="/#explore"><AppIcon name="image" /><span>Explore</span></Link><Link href="/branches"><AppIcon name="branch" /><span>Branches</span></Link><Link href="/account"><AppIcon name="people" /><span>Account</span></Link></nav>
    </div>
  );
}

export function PendingApprovedContent() {
  return <section className="public-pending" aria-labelledby="pending-title"><p className="eyebrow">Not yet published</p><h2 id="pending-title">Content is awaiting client review</h2><p>No approved public copy has been provided for this page. This local preview does not publish legal terms, privacy statements, business contact details, or claims.</p></section>;
}
