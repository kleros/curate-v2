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

const buttonNamed = (name: string) =>
  Array.from(container.querySelectorAll("button")).find((button) => button.textContent === name);

const click = (element?: Element | null) => {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  act(() => {
    element?.dispatchEvent(event);
  });
  return event;
};

const valueText = () =>
  Array.from(container.querySelectorAll("span")).find((span) =>
    span.textContent?.startsWith("(Link could not be verified:")
  )?.textContent ?? "";

const attributesHolding = (needle: string) =>
  Array.from(container.querySelectorAll("*")).filter((element) =>
    Array.from(element.attributes).some((attribute) => attribute.value.includes(needle))
  );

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
      expect(buttonNamed("Policy")).toBeUndefined();
      expect(container.textContent).toContain("Policy");
      expect(valueText()).toBe(`(Link could not be verified: ${value})`);
    }
  );

  it.each([undefined, null, ""])("renders nothing for %s", (value) => {
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(container.innerHTML).toBe("");
  });
});

describe("UnverifiedLink with stored values of any type", () => {
  it.each([1, true, {}, [], 0, Symbol.iterator])("renders nothing and does not throw for %s", (value) => {
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(container.innerHTML).toBe("");
  });

  it("renders a refused value with no children", () => {
    render(<UnverifiedLink value="javascript:alert(1)" />);

    expect(valueText()).toBe("(Link could not be verified: javascript:alert(1))");
  });
});

describe("UnverifiedLink with a very long value", () => {
  const long = "x".repeat(1_000_000);
  const writeText = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    writeText.mockReset().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  });

  it("shows the first 120 characters and an ellipsis", () => {
    render(<UnverifiedLink value={long}>Policy</UnverifiedLink>);

    expect(valueText()).toBe(`(Link could not be verified: ${"x".repeat(120)}…)`);
  });

  it("shows a short value whole, with no expand button", () => {
    render(<UnverifiedLink value={"a".repeat(120)}>Policy</UnverifiedLink>);

    expect(valueText()).toBe(`(Link could not be verified: ${"a".repeat(120)})`);
    expect(buttonNamed("Show full link")).toBeUndefined();
  });

  it("expands in place up to 10,000 characters", () => {
    render(<UnverifiedLink value={long}>Policy</UnverifiedLink>);
    click(buttonNamed("Show full link"));

    expect(valueText()).toBe(`(Link could not be verified: ${"x".repeat(10_000)}…)`);
    expect(buttonNamed("Show full link")).toBeUndefined();
  });

  it("expands a value under 10,000 characters whole", () => {
    render(<UnverifiedLink value={"y".repeat(500)}>Policy</UnverifiedLink>);
    click(buttonNamed("Show full link"));

    expect(valueText()).toBe(`(Link could not be verified: ${"y".repeat(500)})`);
  });

  it("copies the exact full value, untrimmed", () => {
    const padded = ` ${long} `;
    render(<UnverifiedLink value={padded}>Policy</UnverifiedLink>);
    click(buttonNamed("Copy link"));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toBe(padded);
  });

  it("keeps clicks on its buttons from reaching a surrounding card link", () => {
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <UnverifiedLink value={"y".repeat(500)}>Policy</UnverifiedLink>
      </div>
    );

    expect(click(buttonNamed("Copy link")).defaultPrevented).toBe(true);
    expect(click(buttonNamed("Show full link")).defaultPrevented).toBe(true);
    expect(outer).not.toHaveBeenCalled();
  });

  it("never puts the value in an attribute, collapsed or expanded", () => {
    render(<UnverifiedLink value={long}>Policy</UnverifiedLink>);
    expect(attributesHolding("xxxxxxxx")).toEqual([]);
    click(buttonNamed("Show full link"));
    expect(attributesHolding("xxxxxxxx")).toEqual([]);
  });

  it("never puts a short value in an attribute", () => {
    render(<UnverifiedLink value="short-unverified-value">Policy</UnverifiedLink>);

    expect(attributesHolding("short-unverified-value")).toEqual([]);
  });

  it("never puts a whitespace-padded value in an attribute", () => {
    render(<UnverifiedLink value={`  \n${"z".repeat(500)}\t `}>Policy</UnverifiedLink>);
    expect(attributesHolding("zzzzzzzz")).toEqual([]);
    click(buttonNamed("Show full link"));
    expect(attributesHolding("zzzzzzzz")).toEqual([]);
  });

  it("never puts an https value over the cap in an attribute", () => {
    render(<UnverifiedLink value={`https://other.example/${"q".repeat(5000)}`}>Policy</UnverifiedLink>);
    expect(attributesHolding("qqqqqqqq")).toEqual([]);
    click(buttonNamed("Show full link"));
    expect(attributesHolding("qqqqqqqq")).toEqual([]);
  });
});

describe("UnverifiedLink with an https value", () => {
  it("keeps one-click opening for a value of 2048 characters, with no title or href", () => {
    const value = `https://other.example/${"a".repeat(2048 - "https://other.example/".length)}`;
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(attributesHolding("aaaaaaaa")).toEqual([]);
    expect(container.querySelector("[title], [href]")).toBeNull();
    click(buttonNamed("Policy"));
    expect(container.querySelector("[data-testid=warning]")?.textContent).toBe(value);
  });

  it("keeps one-click opening when the value is padded with whitespace", () => {
    render(<UnverifiedLink value={"  https://other.example/policy.pdf \n"}>Policy</UnverifiedLink>);
    click(buttonNamed("Policy"));

    expect(container.querySelector("[data-testid=warning]")?.textContent).toBe("https://other.example/policy.pdf");
  });

  it("shows a value over 2048 characters as clipped text with the expand and copy buttons", () => {
    const value = `https://other.example/${"a".repeat(2100)}`;
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(buttonNamed("Policy")).toBeUndefined();
    expect(valueText()).toBe(`(Link could not be verified: ${value.slice(0, 120)}…)`);
    expect(buttonNamed("Show full link")).toBeDefined();
    expect(buttonNamed("Copy link")).toBeDefined();
  });

  it("does not stall on a value made of nested entities", () => {
    const value = `https://other.example/${"&" + "#38;".repeat(20_000)}`;
    const started = performance.now();
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(performance.now() - started).toBeLessThan(500);
    expect(buttonNamed("Policy")).toBeUndefined();
    expect(valueText()).toBe(`(Link could not be verified: ${value.slice(0, 120)}…)`);
  });

  it("applies the 2048 cap to the stored value, not to its trimmed form", () => {
    render(<UnverifiedLink value={`${" ".repeat(3000)}https://other.example/policy.pdf`}>Policy</UnverifiedLink>);

    expect(buttonNamed("Policy")).toBeUndefined();
    expect(buttonNamed("Copy link")).toBeDefined();
  });
});

describe("UnverifiedLink state", () => {
  it("collapses again when the value changes after an expansion", () => {
    const first = "x".repeat(1000);
    const second = "y".repeat(1000);
    render(<UnverifiedLink value={first}>Policy</UnverifiedLink>);
    click(buttonNamed("Show full link"));
    expect(valueText()).toBe(`(Link could not be verified: ${first})`);

    render(<UnverifiedLink value={second}>Policy</UnverifiedLink>);
    expect(valueText()).toBe(`(Link could not be verified: ${second.slice(0, 120)}…)`);
    expect(buttonNamed("Show full link")).toBeDefined();
  });
});

describe("UnverifiedLink with a URL that has credentials", () => {
  it.each([
    "https://cdn.kleros.link@evil.example/ipfs/policy.pdf",
    "https://user:secret@other.example/policy.pdf",
    "https://:secret@other.example/policy.pdf",
  ])("shows %s as text, with no link button and no href", (value) => {
    render(<UnverifiedLink value={value}>Policy</UnverifiedLink>);

    expect(buttonNamed("Policy")).toBeUndefined();
    expect(container.querySelector("a, [href]")).toBeNull();
    expect(valueText()).toBe(`(Link could not be verified: ${value})`);
  });
});

describe("UnverifiedLink without URL.canParse", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
  });

  afterEach(() => {
    delete (URL as { canParse?: unknown }).canParse;
  });

  it("renders an https value without throwing and shows it as text", () => {
    expect(() =>
      render(<UnverifiedLink value="https://other.example/policy.pdf">Policy</UnverifiedLink>)
    ).not.toThrow();
    expect(buttonNamed("Policy")).toBeUndefined();
    expect(valueText()).toBe("(Link could not be verified: https://other.example/policy.pdf)");
  });
});
