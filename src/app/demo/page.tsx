import Catalogue from "@/demo/components/Catalogue";

export default function DemoShopPage() {
  return (
    <>
      <section className="mb-10">
        <p className="text-xs uppercase tracking-[0.3em] text-gold-500">Presentation prototype</p>
        <h1 className="mt-3 font-display text-4xl text-bone-100 sm:text-5xl">The Demo Menu</h1>
        <p className="mt-3 max-w-2xl text-bone-300">
          A visual walkthrough of how the member catalogue, basket and checkout could look. Every
          item is a fictional sample. Nothing can be bought, reserved or delivered.
        </p>
      </section>
      <Catalogue />
    </>
  );
}
