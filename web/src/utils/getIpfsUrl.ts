import { toGatewayUrl } from "./imageGuard";

export const getIpfsUrl = (url?: string | null): string | null => toGatewayUrl(url);

export const getAttachmentPath = (url?: string | null): string | null => {
  const gatewayUrl = getIpfsUrl(url);
  return gatewayUrl ? `/attachment/?url=${encodeURIComponent(gatewayUrl)}` : null;
};
