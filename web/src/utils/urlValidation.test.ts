// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getAllowedAttachmentUrl, getSafeNavigationUrl, sanitizeHref } from "./urlValidation";

vi.mock("consts/index", () => ({ IPFS_GATEWAY: "https://cdn.kleros.link" }));

describe("getSafeNavigationUrl", () => {
  it("returns an https URL", () => {
    expect(getSafeNavigationUrl("https://example.com/a")).toBe("https://example.com/a");
  });

  it("rejects a URL with a username or password", () => {
    expect(getSafeNavigationUrl("https://cdn.kleros.link@evil.example/x")).toBeUndefined();
    expect(getSafeNavigationUrl("https://user:secret@example.com/x")).toBeUndefined();
    expect(getSafeNavigationUrl("//user@example.com/x")).toBeUndefined();
  });

  it("refuses a value over 2048 characters, while sanitizeHref keeps it", () => {
    const value = `https://other.example/${"a".repeat(3000)}`;
    expect(getSafeNavigationUrl(value)).toBeUndefined();
    expect(sanitizeHref(value)).toBe(value);
  });

  it("keeps a value of exactly 2048 characters", () => {
    const value = `https://other.example/${"a".repeat(2048 - "https://other.example/".length)}`;
    expect(getSafeNavigationUrl(value)).toBe(value);
  });

  it("applies the cap to the stored value, not to its trimmed form", () => {
    expect(getSafeNavigationUrl(`${" ".repeat(3000)}https://other.example/a`)).toBeUndefined();
  });

  it("does not stall on a value made of nested entities", () => {
    const started = performance.now();
    expect(getSafeNavigationUrl(`https://other.example/${"&" + "#38;".repeat(20_000)}`)).toBeUndefined();
    expect(performance.now() - started).toBeLessThan(500);
  });

  it.each([1, true, {}, [], null, undefined])("returns undefined for %s", (value) => {
    expect(getSafeNavigationUrl(value as unknown as string)).toBeUndefined();
  });
});

describe("getAllowedAttachmentUrl", () => {
  it("allows a gateway IPFS URL", () => {
    expect(getAllowedAttachmentUrl("https://cdn.kleros.link/ipfs/QmTestHash/file.pdf")).toBe(
      "https://cdn.kleros.link/ipfs/QmTestHash/file.pdf"
    );
  });

  it("refuses a value over 2048 characters", () => {
    const prefix = "https://cdn.kleros.link/ipfs/QmTestHash/";
    expect(getAllowedAttachmentUrl(prefix + "a".repeat(2048 - prefix.length))).toBe(
      prefix + "a".repeat(2048 - prefix.length)
    );
    expect(getAllowedAttachmentUrl(prefix + "a".repeat(2049 - prefix.length))).toBeUndefined();
  });

  it("does not stall on a value made of nested entities", () => {
    const started = performance.now();
    expect(
      getAllowedAttachmentUrl(`https://cdn.kleros.link/ipfs/QmTestHash/&${"#38;".repeat(20_000)}`)
    ).toBeUndefined();
    expect(performance.now() - started).toBeLessThan(500);
  });

  it("blocks a URL with a username or password", () => {
    expect(getAllowedAttachmentUrl("https://user@cdn.kleros.link/ipfs/QmTestHash/file.pdf")).toBeUndefined();
    expect(getAllowedAttachmentUrl("https://user:secret@cdn.kleros.link/ipfs/QmTestHash/file.pdf")).toBeUndefined();
  });
});

describe("without URL.canParse", () => {
  beforeEach(() => {
    Object.defineProperty(URL, "canParse", { value: undefined, configurable: true });
  });

  afterEach(() => {
    delete (URL as { canParse?: unknown }).canParse;
  });

  it("sanitizeHref returns an empty string instead of throwing", () => {
    expect(() => sanitizeHref("https://other.example/a")).not.toThrow();
    expect(sanitizeHref("https://other.example/a")).toBe("");
  });

  it("getSafeNavigationUrl and getAllowedAttachmentUrl fail closed", () => {
    expect(getSafeNavigationUrl("https://other.example/a")).toBeUndefined();
    expect(getAllowedAttachmentUrl("https://cdn.kleros.link/ipfs/QmTestHash/file.pdf")).toBeUndefined();
  });
});
