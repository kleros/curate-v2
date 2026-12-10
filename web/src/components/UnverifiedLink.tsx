import React, { useState } from "react";
import ExternalLinkWarning from "components/ExternalLinkWarning";
import { getSafeNavigationUrl } from "utils/urlValidation";

const PREVIEW_CHARS = 120;
const EXPANDED_CHARS = 10_000;

const textButtonClass = "ml-1 text-klerosUIComponentsPrimaryBlue hover:underline cursor-pointer";

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}…` : text);

const copy = (text: string) => {
  try {
    navigator.clipboard?.writeText(text)?.catch(() => undefined);
  } catch {
    return;
  }
};

const stopping = (action: () => void) => (event: React.MouseEvent) => {
  event.preventDefault();
  event.stopPropagation();
  action();
};

interface IUnverifiedLink {
  value?: unknown;
  className?: string;
  children?: React.ReactNode;
}

const UnverifiedLink: React.FC<IUnverifiedLink> = ({ value, className, children }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [expandedValue, setExpandedValue] = useState<unknown>(null);
  if (typeof value !== "string" || !/\S/.test(value)) return null;

  const safeUrl = getSafeNavigationUrl(value);
  if (!safeUrl) {
    const isExpanded = expandedValue === value;
    return (
      <span className={`${className ?? ""} select-text text-klerosUIComponentsSecondaryText [overflow-wrap:anywhere]`}>
        {children}{" "}
        <span>{`(Link could not be verified: ${clip(value, isExpanded ? EXPANDED_CHARS : PREVIEW_CHARS)})`}</span>
        {!isExpanded && value.length > PREVIEW_CHARS ? (
          <button type="button" className={textButtonClass} onClick={stopping(() => setExpandedValue(value))}>
            Show full link
          </button>
        ) : null}
        <button type="button" className={textButtonClass} onClick={stopping(() => copy(value))}>
          Copy link
        </button>
      </span>
    );
  }
  return (
    <>
      <button type="button" className={className} onClick={stopping(() => setIsWarningOpen(true))}>
        {children}
      </button>
      <ExternalLinkWarning
        isOpen={isWarningOpen}
        originalUrl={value}
        sanitizedUrl={safeUrl}
        onConfirm={() => {
          window.open(safeUrl, "_blank", "noopener,noreferrer");
          setIsWarningOpen(false);
        }}
        onCancel={() => setIsWarningOpen(false)}
      />
    </>
  );
};

export default UnverifiedLink;
