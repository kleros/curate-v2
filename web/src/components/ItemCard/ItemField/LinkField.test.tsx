// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LinkField from "./LinkField";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

vi.mock("components/ExternalLinkWarning", () => ({
  default: ({ isOpen, sanitizedUrl }: { isOpen: boolean; sanitizedUrl: string }) =>
    isOpen ? <div data-testid="warning">{sanitizedUrl}</div> : null,
}));

if (!("canParse" in URL)) {
  Object.assign(URL, {
    canParse: (url: string) => {
      try {
        return Boolean(new URL(url));
      } catch {
        return false;
      }
    },
  });
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

const render = (element: React.ReactElement) =>
  act(() => {
    root.render(element);
  });

const valueText = () =>
  Array.from(container.querySelectorAll("span")).find((span) =>
    span.textContent?.startsWith("(Link could not be verified:")
  )?.textContent ?? "";

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("LinkField", () => {
  it("opens an https value through the warning", () => {
    render(<LinkField value="https://example.com/a" />);
    const link = container.querySelector("a");
    act(() => {
      link?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector("[data-testid=warning]")?.textContent).toBe("https://example.com/a");
  });

  it("shows a refused value through the shared unverified link, cut to 120 characters", () => {
    const value = `javascript:${"x".repeat(1_000_000)}`;
    render(<LinkField value={value} />);

    expect(container.querySelector("a, [href]")).toBeNull();
    expect(valueText()).toBe(`(Link could not be verified: ${value.slice(0, 120)}…)`);
    expect(container.innerHTML).not.toContain("x".repeat(121));
  });

  it("shows an https value over 2048 characters as clipped text", () => {
    const value = `https://example.com/${"a".repeat(3000)}`;
    render(<LinkField value={value} />);

    expect(container.querySelector("a, [href]")).toBeNull();
    expect(valueText()).toBe(`(Link could not be verified: ${value.slice(0, 120)}…)`);
  });

  it.each(["", 1, true, {}, [], null])("shows only the icon for a stored %s and does not throw", (value) => {
    render(<LinkField value={value as unknown as string} />);

    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.textContent).toBe("");
  });
});
