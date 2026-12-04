import React, { useState } from "react";
import ExternalLinkWarning from "components/ExternalLinkWarning";
import { getSafeNavigationUrl } from "utils/urlValidation";

interface IUnverifiedLink {
  value?: string | null;
  className?: string;
  children: React.ReactNode;
}

const UnverifiedLink: React.FC<IUnverifiedLink> = ({ value, className, children }) => {
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  if (!value) return null;
  const safeUrl = getSafeNavigationUrl(value);
  if (!safeUrl) {
    return (
      <span className={`${className ?? ""} select-text text-klerosUIComponentsSecondaryText [overflow-wrap:anywhere]`}>
        {children} <span>({`Link could not be verified: ${value}`})</span>
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setIsWarningOpen(true);
        }}
      >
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
