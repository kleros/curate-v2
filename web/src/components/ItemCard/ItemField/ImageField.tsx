import React, { useState } from "react";
import { Link } from "react-router-dom";
import { getAttachmentPath } from "utils/getIpfsUrl";
import { toImageUrl } from "utils/imageGuard";
import { useCheckedImage } from "hooks/useCheckedImage";
import { ImageNotPreviewedCard, ImageNotPreviewedLabel } from "components/ImageNotPreviewed";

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

  if (status === "failed") {
    let content: React.ReactNode;
    if (typeof value !== "string" || value.trim() === "")
      content = <span className="text-klerosUIComponentsSecondaryText text-sm">Image unavailable</span>;
    else if (detailed) content = <ImageNotPreviewedCard value={value} className="w-[125px] min-h-[125px]" />;
    else content = <ImageNotPreviewedLabel className="h-10" />;
    return <span ref={ref}>{content}</span>;
  }

  const content =
    status === "ready" ? (
      <img
        className="object-contain"
        width={size}
        height={size}
        src={src}
        alt="Item image"
        onError={() => setBrokenSrc(src)}
      />
    ) : (
      <span className="block" style={{ width: size, height: size }} />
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
