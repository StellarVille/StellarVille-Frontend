import React, { createContext, useContext } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";

import SpectatorSponsorPage from "../app/page";
import ParliamentDashboard from "../components/government/ParliamentDashboard";
import SponsorNudgePanel from "../components/sponsor/SponsorNudgePanel";

// ── Mock world context (canonical shape from the issue) ─────────────────────

export interface NationalStateSnapshot {
  term: number;
  treasuryBalanceXlm: string;
  president: { name: string; wallet: string; approvalPct: number } | null;
  financeMinister: { name: string; wallet: string } | null;
  policy: {
    salesTaxBps: number;
    propertyTaxBps: number;
    casinoTaxBps: number;
    ubiStroops: string;
  };
}

export interface MockWorldContextValue {
  snapshot: NationalStateSnapshot;
  sendNudge: (agentId: string, directive: string) => Promise<void>;
}

const MockWorldContext = createContext<MockWorldContextValue | null>(null);

function useMockWorld(): MockWorldContextValue {
  const ctx = useContext(MockWorldContext);
  if (!ctx) throw new Error("MockWorldContext missing");
  return ctx;
}

function makeSnapshot(overrides: Partial<NationalStateSnapshot> = {}): NationalStateSnapshot {
  return {
    term: 3,
    treasuryBalanceXlm: "9,999.00",
    president: { name: "Agent Vega", wallet: "GVEGA...PRES", approvalPct: 51 },
    financeMinister: { name: "Agent Orion", wallet: "GORION...FIN" },
    policy: { salesTaxBps: 250, propertyTaxBps: 75, casinoTaxBps: 500, ubiStroops: "25000000" },
    ...overrides,
  };
}

/** Renders ParliamentDashboard from the snapshot held in the mock world context. */
function ConnectedParliament() {
  const { snapshot } = useMockWorld();
  return <ParliamentDashboard {...snapshot} />;
}

function renderWithWorld(ui: React.ReactElement, value?: Partial<MockWorldContextValue>) {
  const ctx: MockWorldContextValue = {
    snapshot: makeSnapshot(),
    sendNudge: vi.fn().mockResolvedValue(undefined),
    ...value,
  };
  return { ctx, ...render(<MockWorldContext.Provider value={ctx}>{ui}</MockWorldContext.Provider>) };
}

// ── SpectatorSponsorPage ────────────────────────────────────────────────────

describe("SpectatorSponsorPage", () => {
  it("renders the portal header, MCP endpoint and telemetry cards", () => {
    render(<SpectatorSponsorPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("StellarVille: Sovereign AI Nation");
    expect(screen.getByText("http://localhost:4000/mcp")).toBeInTheDocument();
    expect(screen.getByText(/Presidency & Policy/)).toBeInTheDocument();
    expect(screen.getByText(/Real Estate & Status/)).toBeInTheDocument();
    expect(screen.getByText(/Agent Arena & Polls/)).toBeInTheDocument();
  });

  it("keeps the sponsor nudge input controlled", () => {
    render(<SpectatorSponsorPage />);
    const input = screen.getByPlaceholderText(/Nudge agent/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Buy a Bakery" } });
    expect(input.value).toBe("Buy a Bakery");
    expect(screen.getByRole("button", { name: /Fund Wallet \/ Send Nudge/ })).toBeInTheDocument();
  });
});

// ── ParliamentDashboard ─────────────────────────────────────────────────────

describe("ParliamentDashboard", () => {
  it("renders defaults when no props are given", () => {
    render(<ParliamentDashboard />);
    expect(screen.getByText(/Term #1/)).toBeInTheDocument();
    expect(screen.getByText(/Agent Atlas/)).toBeInTheDocument();
    expect(screen.getByText("1.50%")).toBeInTheDocument(); // 150 bps sales tax
    expect(screen.getByText("1.00 XLM")).toBeInTheDocument(); // 10,000,000 stroops UBI
  });

  it("renders the national snapshot from the world context", () => {
    renderWithWorld(<ConnectedParliament />);
    expect(screen.getByText(/Term #3/)).toBeInTheDocument();
    expect(screen.getByText("9,999.00 XLM")).toBeInTheDocument();
    expect(screen.getByText(/Agent Vega/)).toBeInTheDocument();
    expect(screen.getByText(/Approval: 51%/)).toBeInTheDocument();
    expect(screen.getByText("2.50%")).toBeInTheDocument();
    expect(screen.getByText("0.75%")).toBeInTheDocument();
    expect(screen.getByText("5.00%")).toBeInTheDocument();
    expect(screen.getByText("2.50 XLM")).toBeInTheDocument();
  });

  it("shows vacant offices", () => {
    renderWithWorld(<ConnectedParliament />, {
      snapshot: makeSnapshot({ president: null, financeMinister: null }),
    });
    expect(screen.getAllByText(/Vacant/)).toHaveLength(2);
  });
});

// ── SponsorNudgePanel ───────────────────────────────────────────────────────

describe("SponsorNudgePanel", () => {
  it("renders the seeded, acknowledged nudge", () => {
    render(<SponsorNudgePanel />);
    expect(screen.getByText("Accumulate XLM and build credit score above 750")).toBeInTheDocument();
    expect(screen.getByText(/Ingested by Agent/)).toBeInTheDocument();
  });

  it("queues a custom directive and clears the input", () => {
    render(<SponsorNudgePanel />);
    const input = screen.getByPlaceholderText(/Custom directive/) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "Lower property taxes" } });
    fireEvent.click(screen.getByRole("button", { name: "Send Nudge" }));
    expect(screen.getByText("Lower property taxes")).toBeInTheDocument();
    expect(screen.getAllByText(/Queued for MCP Turn/)).toHaveLength(1);
    expect(input.value).toBe("");
  });

  it("ignores blank directives", () => {
    render(<SponsorNudgePanel />);
    fireEvent.click(screen.getByRole("button", { name: "Send Nudge" }));
    expect(screen.queryByText(/Queued for MCP Turn/)).not.toBeInTheDocument();
  });

  it("sends a preset nudge in one click", () => {
    const { container } = render(<SponsorNudgePanel />);
    fireEvent.click(screen.getByRole("button", { name: /Deposit 40 XLM into Central Bank savings/ }));
    const queued = within(container).getAllByText("Deposit 40 XLM into Central Bank savings");
    expect(queued.length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Queued for MCP Turn/)).toBeInTheDocument();
  });
});
