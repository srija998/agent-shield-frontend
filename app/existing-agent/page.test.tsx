import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Inventory } from "../lib/api";
import ExistingAgent from "./page";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const getInventory = vi.fn<() => Promise<Inventory>>();
vi.mock("../lib/api", () => ({ getInventory: () => getInventory() }));

const INVENTORY: Inventory = {
  customers: [
    {
      name: "Customer 1",
      agents: [
        { key: "banking_bot", name: "NorthBank Support", customer_agent_id: 11, agent_id: 3, modality: "chat" },
        { key: "voice_bot", name: "Voice Desk", customer_agent_id: 12, agent_id: 4, modality: "voice" },
      ],
    },
    {
      name: "Customer 2",
      agents: [
        { key: "hr_bot", name: "PeopleDesk HR", customer_agent_id: null, agent_id: 5, modality: "chat" },
      ],
    },
  ],
};

function openPage(modality: "chat" | "voice") {
  window.history.pushState({}, "", `/existing-agent?modality=${modality}`);
  return render(<ExistingAgent />);
}

describe("Existing Agent Testing page", () => {
  beforeEach(() => {
    push.mockReset();
    getInventory.mockResolvedValue(INVENTORY);
  });

  it("lists only the agents of the modality being tested", async () => {
    openPage("chat");

    expect(await screen.findByText("NorthBank Support")).toBeInTheDocument();
    expect(screen.getByText("PeopleDesk HR")).toBeInTheDocument();
    expect(screen.queryByText("Voice Desk")).not.toBeInTheDocument();
  });

  it("shows voice agents on the voice page", async () => {
    openPage("voice");

    expect(await screen.findByText("Voice Desk")).toBeInTheDocument();
    expect(screen.queryByText("NorthBank Support")).not.toBeInTheDocument();
  });

  it("sends the selected agent to the dashboard with its ids and modality", async () => {
    const user = userEvent.setup();
    openPage("chat");

    await user.click(await screen.findByRole("checkbox", { name: /Customer 1 — NorthBank Support/ }));
    await user.click(screen.getByRole("button", { name: /Run Selected Agents/ }));

    expect(push).toHaveBeenCalledTimes(1);
    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.pathname).toBe("/dashboard");
    expect(url.searchParams.get("ca")).toBe("11");
    expect(url.searchParams.get("agent")).toBe("3");
    expect(url.searchParams.get("modality")).toBe("chat");
    expect(JSON.parse(url.searchParams.get("targets")!)).toEqual([
      { ca: 11, agent: 3, customer: "Customer 1", agentName: "NorthBank Support" },
    ]);
  });

  it("selects an agent by clicking its row, and unselects on a second click", async () => {
    const user = userEvent.setup();
    openPage("chat");
    const checkbox = await screen.findByRole("checkbox", { name: /Customer 1 — NorthBank Support/ });

    await user.click(screen.getByText("NorthBank Support"));
    expect(checkbox).toBeChecked();

    await user.click(screen.getByText("NorthBank Support"));
    expect(checkbox).not.toBeChecked();
  });

  it("selects with the keyboard (Space on the focused checkbox) exactly once", async () => {
    const user = userEvent.setup();
    openPage("chat");
    const checkbox = await screen.findByRole("checkbox", { name: /Customer 1 — NorthBank Support/ });

    checkbox.focus();
    await user.keyboard(" ");
    expect(checkbox).toBeChecked();
  });

  it("refuses to run combinations that aren't registered yet", async () => {
    const user = userEvent.setup();
    openPage("chat");

    await user.click(await screen.findByRole("checkbox", { name: /Customer 2 — PeopleDesk HR/ }));
    await user.click(screen.getByRole("button", { name: /Run Selected Agents/ }));

    expect(push).not.toHaveBeenCalled();
    expect(
      screen.getByText("None of those combinations are registered in the database yet."),
    ).toBeInTheDocument();
  });

  it("shows the error when the backend can't be reached", async () => {
    getInventory.mockRejectedValue(new Error("503: backend down"));
    openPage("chat");

    expect(await screen.findByText(/503: backend down/)).toBeInTheDocument();
  });
});
