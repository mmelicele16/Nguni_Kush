// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EvidencePreview, type EvidencePreviewItem } from "./evidence-preview";

const item: EvidencePreviewItem = {
  id: "evidence-test-id",
  original_filename: "synthetic-evidence.pdf",
  media_type: "application/pdf",
  byte_size: 620,
  version: 2,
  source_information: "Synthetic test fixture",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("protected evidence preview states", () => {
  it("shows a loading state while the protected preview request is pending", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
    render(<EvidencePreview item={item} onClose={() => undefined} />);
    expect(screen.getByRole("status").textContent).toContain("Loading protected preview");
  });

  it("uses a native modal dialog and routes Escape through the close action", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => undefined)));
    const onClose = vi.fn();
    render(<EvidencePreview item={item} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "synthetic-evidence.pdf" });
    expect(dialog.tagName).toBe("DIALOG");
    expect(dialog.hasAttribute("open")).toBe(true);
    fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows an actionable error state if access or retrieval fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => await Promise.resolve(new Response(null, { status: 403 }))));
    render(<EvidencePreview item={item} onClose={() => undefined} />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("download the private file");
  });

  it("explains unsupported formats and keeps the authorized download available", () => {
    vi.stubGlobal("fetch", vi.fn());
    render(<EvidencePreview item={{ ...item, media_type: "application/zip" }} onClose={() => undefined} />);
    expect(screen.getByRole("status").textContent).toContain("This format cannot be previewed");
    expect(screen.getByRole("link", { name: "Download private file" })).toBeTruthy();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("loads a protected PDF in an inline frame and retains its version metadata", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => await Promise.resolve(new Response("%PDF-1.4", { headers: { "content-type": "application/pdf" } }))));
    render(<EvidencePreview item={item} onClose={() => undefined} />);
    const frame = await waitFor(() => screen.getByTitle("Preview of synthetic-evidence.pdf"));
    expect(frame.getAttribute("src")).toContain("preview=1");
    expect(screen.getByText("Private local evidence · Version 2")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Download private file" })).toBeTruthy();
  });
});
