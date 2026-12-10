// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MarkdownImage from "./MarkdownImage";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

vi.mock("hooks/useCheckedImage", () => ({
  useCheckedImage: (url?: string) => ({ ref: () => undefined, status: "ready", src: url }),
}));

vi.mock("components/ExternalLinkWarning", () => ({ default: () => null }));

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

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("MarkdownImage", () => {
  it.each([
    ["a gateway image", "/ipfs/QmWfxEmfEWwM6LDgER2Qp2XZpK1MbDtNp7uGqCS4UPNtgJ/logo.png"],
    ["an image from another host", "https://other.example/x.png"],
  ])("bounds the width and height of %s and keeps its aspect ratio", (_name, src) => {
    act(() => {
      root.render(<MarkdownImage src={src} alt="logo" />);
    });
    const classes = container.querySelector("img")?.className.split(/\s+/) ?? [];

    expect(classes).toEqual(expect.arrayContaining(["max-w-full", "max-h-[600px]", "object-contain"]));
  });
});
