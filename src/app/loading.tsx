export default function StorefrontLoading() {
  return (
    <main className="storefront-shell" aria-busy="true">
      <p className="sr-only" role="status">
        Loading the storefront preview
      </p>
      <div className="preview-ribbon preview-ribbon--skeleton" aria-hidden="true" />
      <section className="loading-preview" aria-hidden="true">
        <div className="loading-preview__line" />
        <div className="loading-preview__title" />
        <div className="loading-preview__copy" />
        <div className="loading-preview__cards">
          <div />
          <div />
          <div />
        </div>
      </section>
    </main>
  );
}
