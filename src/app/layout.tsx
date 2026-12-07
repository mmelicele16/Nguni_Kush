import type { Metadata } from "next";
import { Suspense } from "react";
import { RouteFocusManager } from "@/components/route-focus-manager";
import "./globals.css";
import "./design-system.css";

export const metadata: Metadata = {
  title: "Nguni_Kush — Local Preview",
  description:
    "A local development preview of the Nguni_Kush customer, branch and head-office workspaces.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        {children}
        <Suspense fallback={null}>
          <RouteFocusManager />
        </Suspense>
      </body>
    </html>
  );
}
