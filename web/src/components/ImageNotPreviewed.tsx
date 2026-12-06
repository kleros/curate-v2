import React, { useState } from "react";
import clsx from "clsx";
import ExternalLinkWarning from "components/ExternalLinkWarning";
import { toGatewayUrl, toImageUrl } from "utils/imageGuard";
import { getSafeNavigationUrl } from "utils/urlValidation";

const linkClass = clsx(
  "text-klerosUIComponentsPrimaryBlue hover:underline cursor-pointer rounded-sm",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-klerosUIComponentsPrimaryBlue"
);

const MAX_TEXT = 120;

const ImageIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-5-5L5 21" />
  </svg>
);

const OpenLink: React.FC<{ value: string }> = ({ value }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const gatewayUrl = toGatewayUrl(value);
  const imageUrl = toImageUrl(value);
  const externalUrl = !gatewayUrl && imageUrl ? getSafeNavigationUrl(imageUrl) : undefined;

  // The gateway is a separate origin, so an SVG opened there cannot script the app.
  if (gatewayUrl)
    return (
      <a className={linkClass} href={gatewayUrl} target="_blank" rel="noopener noreferrer">
        Open in a new tab
      </a>
    );
  if (!externalUrl)
    return (
      <span className="select-text [overflow-wrap:anywhere]">
        {value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className={linkClass}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsWarningOpen(true);
        }}
      >
        Open in a new tab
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
  );
};

// Shown in detail views where an image the check refused or could not load would otherwise be hidden.
export const ImageNotPreviewedCard: React.FC<{ value: string; className?: string }> = ({ value, className }) => (
  <span
    className={clsx(
      "flex flex-col items-center justify-center gap-1 p-2 text-center text-xs",
      "border rounded-sm border-klerosUIComponentsStroke text-klerosUIComponentsSecondaryText",
      className
    )}
  >
    <ImageIcon />
    <span>Image not previewed here</span>
    <OpenLink value={value} />
  </span>
);

// For cards that are already a link to the detail view, so it holds no link of its own.
export const ImageNotPreviewedLabel: React.FC<{ className?: string }> = ({ className }) => (
  <span
    className={clsx(
      "flex items-center justify-center text-center text-sm text-klerosUIComponentsSecondaryText",
      className
    )}
  >
    Image not previewed
  </span>
);
