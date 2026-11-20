import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { clearToken, getToken } from "../lib/auth";
import LoginPage from "./page";

function setup(status: number, body: unknown, search = "") {
  window.__AGENTSHIELD_CONFIG__ = { apiUrl: "https://api.example.com", defaultAgentUrl: "", defaultAgentName: "" };
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })),
  );
  const assign = vi.fn();
  vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, search, assign });
  render(<LoginPage />);
  return { assign };
}

afterEach(() => clearToken());

describe("LoginPage", () => {
  it("asks for a token when the field is empty", async () => {
    setup(200, {});
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByRole("alert")).toHaveTextContent("Paste your access token.");
  });

  it("shows an error and stores nothing for a rejected token", async () => {
    const { assign } = setup(401, { detail: "Missing or invalid API token" });
    await userEvent.type(screen.getByLabelText("Token"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/isn't valid/)).toBeInTheDocument();
    expect(getToken()).toBeNull();
    expect(assign).not.toHaveBeenCalled();
  });

  it("stores a valid token and returns to the page the user came from", async () => {
    const { assign } = setup(200, { name: "alice", auth_enabled: true }, "?next=%2Fflows");
    await userEvent.type(screen.getByLabelText("Token"), "  ash_good  ");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith("/flows"));
    expect(getToken()).toBe("ash_good");
  });

  it("toggles token visibility", async () => {
    setup(200, {});
    const input = screen.getByLabelText("Token");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show token" }));
    expect(input).toHaveAttribute("type", "text");
  });
});
