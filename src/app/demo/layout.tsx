import type { Metadata } from "next";
import { DemoBasketProvider } from "@/demo/basket";
import DemoShell from "@/demo/components/DemoShell";

export const metadata: Metadata = {
  title: "Demo Shop",
  description: "Development demonstration only. No real orders or payments are processed.",
  // Never let the demo be indexed as if it were a real storefront.
  robots: { index: false, follow: false },
};

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <DemoBasketProvider>
      <DemoShell />
      <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-10 sm:px-6">{children}</main>
      <footer className="border-t border-white/10 bg-forest-900 px-4 py-8 text-center text-xs leading-relaxed text-bone-300/80">
        <p className="mx-auto max-w-2xl">
          This is a development demonstration. All products, prices, members and orders are
          fictional. Nothing here is for sale, implies availability or legal approval, or
          is connected to any payment, ordering or fulfilment service.
        </p>
      </footer>
    </DemoBasketProvider>
  );
}
