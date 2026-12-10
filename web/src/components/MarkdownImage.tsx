import React, { useState } from "react";
import ExternalLinkWarning from "components/ExternalLinkWarning";
import { useCheckedImage } from "hooks/useCheckedImage";
import { toGatewayUrl } from "utils/imageGuard";
import { getSafeNavigationUrl } from "utils/urlValidation";

const linkButtonClass =
  "inline text-klerosUIComponentsPrimaryBlue hover:underline cursor-pointer [overflow-wrap:anywhere]";
const noteClass = "text-klerosUIComponentsSecondaryText";

const WarnedLink: React.FC<{ url: string; label: string }> = ({ url, label }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  return (
    <>
      <button type="button" className={linkButtonClass} onClick={() => setIsWarningOpen(true)}>
        {label}
      </button>
      <ExternalLinkWarning
        isOpen={isWarningOpen}
        sanitizedUrl={url}
        onConfirm={() => {
          window.open(url, "_blank", "noopener,noreferrer");
          setIsWarningOpen(false);
        }}
        onCancel={() => setIsWarningOpen(false)}
      />
    </>
  );
};

// Gateway and other https images both go through the size check; on failure only a link is shown.
const MarkdownImage: React.FC<{ src?: string; alt?: string; title?: string }> = ({ src, alt, title }) => {
  const gatewayUrl = toGatewayUrl(src);
  const otherUrl = gatewayUrl || !src ? undefined : getSafeNavigationUrl(src);
  const { ref, status: checkStatus, src: checkedSrc } = useCheckedImage(gatewayUrl ?? otherUrl);
  const [brokenSrc, setBrokenSrc] = useState<string>();
  const status = checkedSrc && checkedSrc === brokenSrc ? "failed" : checkStatus;

  let content: React.ReactNode = alt ? <span className={noteClass}>{alt}</span> : null;
  if (status === "ready")
    content = (
      <img
        className="inline-block max-w-full max-h-[600px] h-auto object-contain"
        src={checkedSrc}
        onError={() => setBrokenSrc(checkedSrc)}
        {...{ alt, title }}
      />
    );
  else if (status === "loading") content = <span className={noteClass}>{alt || "Loading image"}</span>;
  else if (gatewayUrl)
    content = (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className={noteClass}>Image could not be shown</span>
        <a className={linkButtonClass} href={gatewayUrl} target="_blank" rel="noopener noreferrer">
          Open file
        </a>
      </span>
    );
  else if (otherUrl) content = <WarnedLink url={otherUrl} label={`Image from ${new URL(otherUrl).host}`} />;
  return <span ref={ref}>{content}</span>;
};

export default MarkdownImage;
