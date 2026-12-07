// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroCarousel } from "./hero-carousel";
import type { HeroCarouselSlide } from "../domain/models";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const slides = ["Landscape study", "Space study", "Pattern study", "Neighbourhood study"].map((title, index) => ({
  id: `slide-${index + 1}`, mediaId: `media-${index + 1}`, imageUrl: `/development-fixtures/carousel-${index + 1}.webp`, imageAlt: `${title} image`, imageTitle: title,
  imageReviewStatus: "draft", title, description: `${title} demonstration description.`, destination: "none" as const, position: index,
  enabled: false, developmentFixture: true, status: "draft" as const, statusBeforeArchive: null, assignedReviewerIdentityId: null,
  createdByIdentityId: null, submittedByIdentityId: null, reviewedByIdentityId: null, publishedByIdentityId: null, reviewNote: "",
  publishedAt: null, archivedAt: null, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z",
})) satisfies HeroCarouselSlide[];

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("hero carousel interaction", () => {
  it("moves through slides with controls, pagination, keyboard, and pause", () => {
    const { container } = render(<HeroCarousel slides={slides} localPreview />);
    const carousel = container.querySelector(".hero-carousel")!;
    expect(screen.getByRole("heading", { level: 1, name: "Landscape study" })).toBeTruthy();
    expect(screen.getByText("Development sample · not published")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next slide" }));
    expect(screen.getByRole("heading", { level: 1, name: "Space study" })).toBeTruthy();
    fireEvent.keyDown(carousel, { key: "ArrowRight" });
    expect(screen.getByRole("heading", { level: 1, name: "Pattern study" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 4: Neighbourhood study" }));
    expect(screen.getByRole("heading", { level: 1, name: "Neighbourhood study" })).toBeTruthy();
    expect(within(screen.getByRole("group", { name: "Choose slide" })).getByRole("button", { name: /slide 4/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Pause carousel" }));
    expect(screen.getByRole("button", { name: "Play carousel" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous slide" }));
    expect(screen.getByRole("heading", { level: 1, name: "Pattern study" })).toBeTruthy();
  });

  it("shows a clear empty state when there are no authorized public slides", () => {
    render(<HeroCarousel slides={[]} />);
    expect(screen.getByRole("status").textContent).toContain("No public slides");
    expect(screen.getByRole("status").textContent).toContain("when authorized");
  });
});
