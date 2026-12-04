// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UnverifiedLink from "./UnverifiedLink";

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

describe("UnverifiedLink", () => {
  it("opens the warning for an https value and does not navigate", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<UnverifiedLink value="https://example.com/policy.pdf">Policy</UnverifiedLink>);

    expect(container.querySelector("[href]")).toBeNull();
    expect(container.querySelector("[data-testid=warning]")).toBeNull();

    const button = container.querySelector("button");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => {
      button?.dispatchEvent(click);
    });

    expect(click.defaultPrevented).toBe(true);
    expect(container.querySelector("[data-testid=warning]")?.textContent).toBe("https://example.com/policy.pdf");
    expect(open).not.toHaveBeenCalled();
  });

  it.each(["javascript:alert(1)", "/ipfs/not-a-cid", "http://example.com/a.pdf", "data:text/html,x"])(
    "shows %s as text with no href",
    (value) => {
      render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

      expect(container.querySelector("[href]")).toBeNull();
      expect(container.querySelector("button")).toBeNull();
      expect(container.textContent).toBe(`Policy (Link could not be verified: ${value})`);
    }
  );

  it.each([undefined, null, ""])("renders nothing for %s", (value) => {
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(container.innerHTML).toBe("");
  });
});
