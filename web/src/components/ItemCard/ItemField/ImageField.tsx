import React, { useState } from "react";
import ExternalLinkWarning from "components/ExternalLinkWarning";
import { getSafeNavigationUrl } from "utils/urlValidation";
import { Link } from "react-router-dom";
import { getAttachmentPath } from "utils/getIpfsUrl";
import { toImageUrl } from "utils/imageGuard";
import { useCheckedImage } from "hooks/useCheckedImage";

export interface IImageField {
  value: string;
  detailed?: boolean;
}

const ImageField: React.FC<IImageField> = ({ value, detailed }) => {
  const size = detailed ? 125 : 40;
  const { ref, status: checkStatus, src } = useCheckedImage(toImageUrl(value));
  const [brokenSrc, setBrokenSrc] = useState<string>();
  const status = src && src === brokenSrc ? "failed" : checkStatus;
  const path = getAttachmentPath(value);
  const externalUrl = path ? undefined : getSafeNavigationUrl(value);
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const content = (
    <>
      {status === "ready" ? (
        <img
          className="object-contain"
          width={size}
          height={size}
          src={src}
          alt="Item image"
          onError={() => setBrokenSrc(src)}
        />
      ) : null}
      {status === "loading" ? <span className="block" style={{ width: size, height: size }} /> : null}
      {status === "failed" && !externalUrl ? (
        <span className="text-klerosUIComponentsSecondaryText text-sm">Image unavailable</span>
      ) : null}
      {status === "failed" && externalUrl ? (
        <>
          <button
            type="button"
            className="text-klerosUIComponentsPrimaryBlue text-sm"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setIsWarningOpen(true);
            }}
          >
            Image from {new URL(externalUrl).host}
          </button>
          <ExternalLinkWarning
            isOpen={isWarningOpen}
            originalUrl={value}
            sanitizedUrl={externalUrl}
            onConfirm={() => {
              window.open(externalUrl, "_blank", "noopener,noreferrer");
              setIsWarningOpen(false);
            }}
            onCancel={() => setIsWarningOpen(false)}
          />
        </>
      ) : null}
    </>
  );
  return path ? (
    <Link ref={ref} to={path}>
      {content}
    </Link>
  ) : (
    <span ref={ref}>{content}</span>
  );
};

export default ImageField;
