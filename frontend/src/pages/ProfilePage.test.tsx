import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState, type SessionUser } from "../app/auth/AuthContext.js";
import { ProfilePage } from "./ProfilePage.js";

const user: SessionUser = {
  id: "own-profile",
  name: "Session snapshot",
  email: "session@example.invalid",
  department: null,
  role: "employee",
};

function profile(state: Partial<AuthState> = {}) {
  const value: AuthState = {
    status: "authenticated", user, accessToken: "test-token", signOut: async () => {},
    ...state,
  };
  return <AuthContext.Provider value={value}><ProfilePage user={value.user ?? user} /></AuthContext.Provider>;
}

afterEach(() => vi.restoreAllMocks());

describe("S11 own profile", () => {
  it("T-OP20-1 shows server-verified read-only fields and keeps sign-out available", async () => {
    const fetchProfile = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ ...user, name: "Directory name" }),
    );
    const signOut = vi.fn(async () => {});
    render(profile({ signOut }));
    expect(screen.getByRole("status")).toHaveTextContent("Loading your profile");
    expect(await screen.findByText("Directory name")).toBeVisible();
    expect(screen.queryByText("Session snapshot")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(fetchProfile).toHaveBeenCalledWith(expect.stringMatching(/\/profile$/),
      expect.objectContaining({ headers: { Authorization: "Bearer test-token" }, cache: "no-store" }));
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("T-SEC-14b does not render a mismatched identity and permits retry", async () => {
    const fetchProfile = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ ...user, id: "different-user", name: "Other staff" }))
      .mockResolvedValueOnce(Response.json({ ...user, name: "Directory name" }));
    render(profile());
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load");
    expect(screen.queryByText("Other staff")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry loading profile/i }));
    expect(await screen.findByText("Directory name")).toBeVisible();
    expect(fetchProfile).toHaveBeenCalledTimes(2);
  });

  it("keeps UI-only synthetic profiles available without fetching institutional data", () => {
    const fetchProfile = vi.spyOn(globalThis, "fetch");
    render(profile({ demoMode: true, demoAvailability: "unavailable" }));
    expect(screen.getByText("Session snapshot")).toBeVisible();
    expect(screen.getByText("Synthetic profile for UI preview only.")).toBeVisible();
    expect(fetchProfile).not.toHaveBeenCalled();
  });

  it("does not show the previous profile after switching sessions", async () => {
    const fetchProfile = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ ...user, name: "First profile" }))
      .mockResolvedValueOnce(Response.json({ ...user, id: "next-id", name: "Next profile" }));
    const { rerender } = render(profile());
    expect(await screen.findByText("First profile")).toBeVisible();
    rerender(profile({ user: { ...user, id: "next-id" }, accessToken: "next-token" }));
    expect(screen.queryByText("First profile")).not.toBeInTheDocument();
    expect(await screen.findByText("Next profile")).toBeVisible();
    expect(fetchProfile.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
