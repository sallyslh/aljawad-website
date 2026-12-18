import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import useHistoryLayers from "./useHistoryLayers";

// A tiny stand-in for App: a page (menu or dish) plus an optional panel.
function Harness() {
  const [view, setView] = useState("menu");
  const [panel, setPanel] = useState(false);
  useHistoryLayers((view !== "menu" ? 1 : 0) + (panel ? 1 : 0), () => {
    if (panel) setPanel(false);
    else if (view !== "menu") setView("menu");
  });
  return (
    <div>
      <p>view:{view} panel:{String(panel)}</p>
      <button onClick={() => setView("dish")}>open dish</button>
      <button onClick={() => setView("menu")}>arrow back</button>
      <button onClick={() => setPanel(true)}>open panel</button>
    </div>
  );
}

// jsdom fires popstate asynchronously after history.back()/go().
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

describe("useHistoryLayers", () => {
  it("phone back closes the panel first, then the page", async () => {
    render(<Harness />);
    const start = window.history.length;
    fireEvent.click(screen.getByText("open dish"));
    fireEvent.click(screen.getByText("open panel"));
    expect(window.history.length).toBe(start + 2);

    act(() => window.history.back());
    await settle();
    expect(screen.getByText("view:dish panel:false")).toBeInTheDocument();

    act(() => window.history.back());
    await settle();
    expect(screen.getByText("view:menu panel:false")).toBeInTheDocument();
  });

  it("the in-app back arrow rewinds history so phone back doesn't need two swipes", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("open dish"));
    const stateWhileOpen = window.history.state;
    expect(stateWhileOpen?.ajLayer).toBe(1);

    fireEvent.click(screen.getByText("arrow back"));
    await settle();
    expect(screen.getByText("view:menu panel:false")).toBeInTheDocument();
    expect(window.history.state?.ajLayer).toBeUndefined();
  });
});
