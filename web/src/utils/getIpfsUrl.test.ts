import { describe, expect, it } from "vitest";
import { getAttachmentPath, getIpfsUrl } from "./getIpfsUrl";

// Same value as DEFAULT_LIST_LOGO in consts/index, which cannot load here without generated build files.
const DEFAULT_LIST_LOGO = "ipfs://QmWfxEmfEWwM6LDgER2Qp2XZpK1MbDtNp7uGqCS4UPNtgJ/symbol-CURATE.png";
const POLICY_EXAMPLE = "/ipfs/QmVcsLZYoXhzeM7S828aMK8Wh3VyUiSaKUG4YFYR2KjLyD/auditors-acceptance-policy-v1.pdf";

describe("getIpfsUrl", () => {
  it("resolves the default list logo and the policy example", () => {
    expect(getIpfsUrl(DEFAULT_LIST_LOGO)).toMatch(/^https:\/\/cdn\.kleros\.link\/ipfs\/Qm/);
    expect(getIpfsUrl(POLICY_EXAMPLE)).toBe(`https://cdn.kleros.link${POLICY_EXAMPLE}`);
  });

  it("returns null for missing or off-gateway values", () => {
    expect(getIpfsUrl(undefined)).toBeNull();
    expect(getIpfsUrl("")).toBeNull();
    expect(getIpfsUrl("https://example.com/logo.png")).toBeNull();
  });
});

describe("getAttachmentPath", () => {
  it("passes the gateway URL for an IPFS value", () => {
    const path = getAttachmentPath(POLICY_EXAMPLE) ?? "";
    expect(new URLSearchParams(path.split("?")[1]).get("url")).toBe(`https://cdn.kleros.link${POLICY_EXAMPLE}`);
  });

  it("returns null for any other value", () => {
    expect(getAttachmentPath("https://example.com/a?b=1&c=2")).toBeNull();
    expect(getAttachmentPath("ar://" + "a".repeat(43))).toBeNull();
    expect(getAttachmentPath(undefined)).toBeNull();
  });
});
