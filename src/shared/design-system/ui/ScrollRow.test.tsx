// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ScrollRow } from "./ScrollRow";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  HTMLElement.prototype.setPointerCapture = () => {};
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function drawRow() {
  const open = vi.fn();
  render(
    <ScrollRow data-testid="row">
      <button type="button" onClick={open}>
        Card
      </button>
    </ScrollRow>,
  );
  const row = screen.getByTestId("row");
  Object.defineProperty(row, "scrollWidth", { value: 800 });
  Object.defineProperty(row, "clientWidth", { value: 400 });
  const card = screen.getByRole("button", { name: "Card" });
  // A mouse press on the card that moves past the slop, then lets go.
  const drag = () => {
    const at = { pointerId: 1, pointerType: "mouse", button: 0 };
    fireEvent.pointerDown(card, { ...at, clientX: 100 });
    fireEvent.pointerMove(card, { ...at, clientX: 60 });
    fireEvent.pointerUp(card, { ...at, clientX: 60 });
  };
  return { open, card, drag };
}

it("keeps the click a drag ends on from opening the card", () => {
  const { open, card, drag } = drawRow();
  drag();
  fireEvent.click(card, { detail: 1 });
  expect(open).not.toHaveBeenCalled();
});

it("opens the card from the keyboard after a drag that no click followed", () => {
  const { open, card, drag } = drawRow();
  drag();
  // Enter on a focused button dispatches a click with no press count.
  fireEvent.click(card, { detail: 0 });
  expect(open).toHaveBeenCalledOnce();
});

it("opens the card on a later click after a drag that no click followed", async () => {
  const { open, card, drag } = drawRow();
  drag();
  await new Promise((resolve) => setTimeout(resolve));
  fireEvent.click(card, { detail: 1 });
  expect(open).toHaveBeenCalledOnce();
});

it("glides past a hidden item rather than stopping on it", () => {
  render(
    <ScrollRow data-testid="row">
      <div data-testid="first">First</div>
      <div hidden>Blank</div>
      <div data-testid="last">Last</div>
    </ScrollRow>,
  );
  const row = screen.getByTestId("row");
  let left = 0;
  Object.defineProperties(row, {
    scrollWidth: { value: 1200 },
    clientWidth: { value: 400 },
    scrollLeft: { get: () => left, set: (value: number) => (left = value) },
  });
  // Shown items start at 0 and 600 along the row; the hidden one has no box.
  const place = (testId: string, start: number) => {
    const item = screen.getByTestId(testId);
    const box = () => ({ left: start - left }) as DOMRect;
    item.getBoundingClientRect = box;
    item.getClientRects = () => [box()] as unknown as DOMRectList;
  };
  place("first", 0);
  place("last", 600);
  const at = { pointerId: 1, pointerType: "mouse", button: 0 };
  fireEvent.pointerDown(row, { ...at, clientX: 500 });
  fireEvent.pointerMove(row, { ...at, clientX: 250 });
  fireEvent.pointerUp(row, { ...at, clientX: 250 });
  // Let go at 250 with no speed: the nearest item start is the first's.
  expect(left).toBe(0);
});

it("brings a card that keyboard focus lands on fully into view, but not one a mouse presses", async () => {
  render(
    <ScrollRow data-testid="row">
      {["First", "Second", "Third"].map((name) => (
        <button key={name} type="button">
          {name}
        </button>
      ))}
    </ScrollRow>,
  );
  const row = screen.getByTestId("row");
  let left = 0;
  Object.defineProperties(row, {
    scrollWidth: { value: 900 },
    clientWidth: { value: 400 },
    scrollLeft: { get: () => left, set: (value: number) => (left = value) },
  });
  row.getBoundingClientRect = () => ({ left: 0, right: 400 }) as DOMRect;
  // Cards 280 wide, 300 apart: the second starts in view and ends past the edge.
  ["First", "Second", "Third"].forEach((name, index) => {
    screen.getByRole("button", { name }).getBoundingClientRect = () =>
      ({
        left: index * 300 - left,
        right: index * 300 + 280 - left,
      }) as DOMRect;
  });
  const frame = () =>
    act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  const second = screen.getByRole("button", { name: "Second" });
  const at = { pointerId: 1, pointerType: "mouse", button: 0 };
  fireEvent.pointerDown(second, { ...at, clientX: 350 });
  act(() => second.focus());
  await frame();
  expect(left).toBe(0);
  fireEvent.pointerUp(second, { ...at, clientX: 350 });
  act(() => second.blur());
  // Tab moves focus from the keyboard, so it shows as focus-visible.
  fireEvent.keyDown(document.body, { key: "Tab" });
  act(() => second.focus());
  await frame();
  expect(left).toBe(300);
});
