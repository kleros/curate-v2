// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toGatewayUrl } from "utils/imageGuard";
import { ImageNotPreviewedCard, ImageNotPreviewedLabel } from "./ImageNotPreviewed";
import ImageField from "./ItemCard/ItemField/ImageField";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

vi.mock("components/ExternalLinkWarning", () => ({
  default: ({ isOpen, sanitizedUrl }: { isOpen: boolean; sanitizedUrl: string }) =>
    isOpen ? <div data-testid="warning">{sanitizedUrl}</div> : null,
}));

const check = vi.hoisted(() => ({ status: "failed", src: undefined as string | undefined }));

vi.mock("hooks/useCheckedImage", () => ({
  useCheckedImage: () => ({ ref: () => undefined, ...check }),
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

const IPFS_IMAGE = "/ipfs/QmWfxEmfEWwM6LDgER2Qp2XZpK1MbDtNp7uGqCS4UPNtgJ/logo.svg";

let container: HTMLDivElement;
let root: Root;

const render = (element: React.ReactElement) =>
  act(() => {
    root.render(<MemoryRouter>{element}</MemoryRouter>);
  });

beforeEach(() => {
  check.status = "failed";
  check.src = undefined;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("ImageNotPreviewedCard", () => {
  it("links an IPFS image to the gateway in a new tab", () => {
    render(<ImageNotPreviewedCard value={IPFS_IMAGE} />);

    const link = container.querySelector("a");
    expect(container.textContent).toContain("Image not previewed here");
    expect(link?.textContent).toBe("Open in a new tab");
    expect(link?.getAttribute("href")).toBe(toGatewayUrl(IPFS_IMAGE));
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("opens the warning for an image on another https host and does not navigate", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<ImageNotPreviewedCard value="https://example.com/logo.svg" />);

    expect(container.querySelector("[href]")).toBeNull();
    const button = container.querySelector("button");
    expect(button?.textContent).toBe("Open in a new tab");

    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    act(() => {
      button?.dispatchEvent(click);
    });

    expect(click.defaultPrevented).toBe(true);
    expect(container.querySelector("[data-testid=warning]")?.textContent).toBe("https://example.com/logo.svg");
    expect(open).not.toHaveBeenCalled();
  });

  it.each(["http://example.com/logo.png", "javascript:alert(1)", "data:image/svg+xml,<svg/>"])(
    "shows %s as text with no href",
    (value) => {
      render(<ImageNotPreviewedCard value={value} />);

      expect(container.querySelector("[href]")).toBeNull();
      expect(container.querySelector("button")).toBeNull();
      expect(container.textContent).toBe(`Image not previewed here${value}`);
    }
  );

  it("cuts a long non-https value to 120 characters and keeps it out of attributes", () => {
    const value = `data:image/svg+xml;base64,${"A".repeat(1024 * 1024)}`;
    render(<ImageNotPreviewedCard value={value} />);

    const text = container.querySelector(".select-text")?.textContent ?? "";
    expect(text.length).toBeLessThanOrEqual(121);
    expect(text).toBe(`${value.slice(0, 120)}…`);
    expect(container.innerHTML.length).toBeLessThan(2000);
  });
});

describe("ImageNotPreviewedLabel", () => {
  it("shows the label with no link or button", () => {
    render(<ImageNotPreviewedLabel />);

    expect(container.textContent).toBe("Image not previewed");
    expect(container.querySelector("a, button")).toBeNull();
  });
});

describe("ImageField when the check failed", () => {
  it("shows the card in the detail view, outside the attachment link", () => {
    render(<ImageField value={IPFS_IMAGE} detailed />);

    expect(container.textContent).toContain("Image not previewed here");
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(container.querySelector("a")?.getAttribute("href")).toBe(toGatewayUrl(IPFS_IMAGE));
  });

  it("shows the label in the list view with no link of its own", () => {
    render(<ImageField value="https://example.com/logo.svg" />);

    expect(container.textContent).toBe("Image not previewed");
    expect(container.querySelector("a, button")).toBeNull();
  });

  it("keeps the placeholder while the check is running", () => {
    check.status = "loading";
    render(<ImageField value={IPFS_IMAGE} detailed />);

    expect(container.textContent).toBe("");
  });

  it("shows the card when a checked image fails to decode", () => {
    check.status = "ready";
    check.src = "blob:checked";
    render(<ImageField value={IPFS_IMAGE} detailed />);

    act(() => {
      container.querySelector("img")?.dispatchEvent(new Event("error"));
    });

    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("Image not previewed here");
  });

  it("keeps the unavailable text for an empty value", () => {
    render(<ImageField value="" detailed />);

    expect(container.textContent).toBe("Image unavailable");
  });
});
