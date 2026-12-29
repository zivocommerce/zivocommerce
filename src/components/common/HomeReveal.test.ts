// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomeReveal from "./HomeReveal";

let root: Root;
let container: HTMLDivElement;
const props = { children: "Products", delayMs: 180 };
const shelf = createElement(HomeReveal, props);

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("renders visible content on the server and without an observer", () => {
  expect(renderToStaticMarkup(shelf)).not.toContain("zivo-flag-waiting");
  vi.stubGlobal("IntersectionObserver", undefined);
  act(() => root.render(shelf));
  expect(container.firstElementChild?.className).toBe("zivo-start-unveil");
});

it("keeps the shelf visible when observation fails", () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {
        throw new Error("unavailable");
      }
      disconnect() {}
    },
  );
  act(() => root.render(shelf));
  expect(container.firstElementChild?.className).toBe("zivo-start-unveil");
});

it("animates a shelf only after confirming it is below the viewport", () => {
  let notify: (entries: Partial<IntersectionObserverEntry>[]) => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: typeof notify) {
        notify = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  act(() => root.render(shelf));
  const el = container.firstElementChild!;
  expect(el.className).toBe("zivo-start-unveil");
  notify!([
    {
      isIntersecting: false,
      boundingClientRect: new DOMRect(0, 2000, 400, 200),
    },
  ]);
  expect(el.classList.contains("zivo-flag-waiting")).toBe(true);
  notify!([{ isIntersecting: true }]);
  expect(el.className).toBe("zivo-start-unveil");
  expect(disconnect).toHaveBeenCalledOnce();
});
