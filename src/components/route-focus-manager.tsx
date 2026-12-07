"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** Move keyboard and assistive-technology context to the new page after client navigation. */
export function RouteFocusManager() {
  const pathname = usePathname();
  const previousPathname = useRef<string | null>(null);

  useEffect(() => {
    if (previousPathname.current === null) {
      previousPathname.current = pathname;
      return;
    }

    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    const timer = window.setTimeout(() => {
      const target = [...document.querySelectorAll<HTMLElement>("main h1")]
        .find((heading) => heading.getClientRects().length > 0 && !heading.closest("[hidden], [aria-hidden='true']"))
        ?? document.querySelector<HTMLElement>("main");

      if (!target) return;
      target.tabIndex = -1;
      target.classList.add("route-focus-target");
      target.focus({ preventScroll: true });
    }, 100);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  return null;
}
