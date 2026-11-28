"use client";

interface StorefrontErrorProps {
  error: unknown;
  retry: () => void;
}

export default function StorefrontError({ retry }: StorefrontErrorProps) {
  return (
    <main className="storefront-shell error-state">
      <p className="eyebrow">Local preview</p>
      <h1>The storefront preview could not load.</h1>
      <p>Try loading the local preview again.</p>
      <button type="button" className="retry-button" onClick={retry}>
        Try again
      </button>
    </main>
  );
}
