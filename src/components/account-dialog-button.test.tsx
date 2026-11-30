// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AccountDialogButton } from "./account-dialog-button";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  navigation.replace.mockReset();
  navigation.refresh.mockReset();
});

it("closes the customer account dialog before navigating after sign-out", async () => {
  vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce({ ok: true, json: async () => ({ authenticated: true }) } as Response)
    .mockResolvedValueOnce({ ok: true } as Response);

  render(<AccountDialogButton />);
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  const signOut = await screen.findByRole("button", { name: "Sign out" });
  const dialog = screen.getByRole("dialog");

  fireEvent.click(signOut);

  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/sign-in?session=signed-out"));
  expect(dialog.hasAttribute("open")).toBe(false);
  expect(navigation.refresh).toHaveBeenCalledOnce();
});
