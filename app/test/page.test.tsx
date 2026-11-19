import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ChooseModality from "./page";

describe("Choose modality page", () => {
  it("offers chat and voice, each carrying its modality forward to /start", () => {
    render(<ChooseModality />);

    expect(screen.getByRole("link", { name: /Test Chat Agent/ })).toHaveAttribute(
      "href",
      "/start?modality=chat",
    );
    expect(screen.getByRole("link", { name: /Test Voice Agent/ })).toHaveAttribute(
      "href",
      "/start?modality=voice",
    );
  });
});
