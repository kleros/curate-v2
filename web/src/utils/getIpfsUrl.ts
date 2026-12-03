import { toGatewayUrl } from "./imageGuard";

export const getIpfsUrl = (url?: string | null): string | null => toGatewayUrl(url);

// Null for anything that is not a valid CID on the gateway, so callers render no link.
export const getAttachmentPath = (url?: string | null): string | null => {
  const gatewayUrl = getIpfsUrl(url);
  return gatewayUrl ? `/attachment/?url=${encodeURIComponent(gatewayUrl)}` : null;
};
