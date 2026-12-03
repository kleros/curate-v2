import React from "react";
import { Link } from "react-router-dom";
import PDFIcon from "svgs/icons/pdf.svg";
import { getAttachmentPath } from "utils/getIpfsUrl";

export interface IFileField {
  value: string;
  label: string;
  detailed?: boolean;
}

const FileField: React.FC<IFileField> = ({ value, label }) => {
  const path = getAttachmentPath(value);
  if (!path)
    return (
      <span className="flex gap-2">
        <PDFIcon />
        {label}
      </span>
    );
  return (
    <Link className="flex gap-2" to={path} onClick={(event) => event.stopPropagation()}>
      <PDFIcon />
      {label}
    </Link>
  );
};

export default FileField;
