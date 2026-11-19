// Adds DOM matchers (toBeInTheDocument, toHaveAttribute, …) to Vitest's expect, and
// unmounts rendered components between tests.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  delete window.__AGENTSHIELD_CONFIG__;
});
