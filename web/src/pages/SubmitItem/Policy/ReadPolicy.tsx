import React from "react";
import { useRegistryDetailsContext } from "context/RegistryDetailsContext";
import { getAttachmentPath } from "utils/getIpfsUrl";
import { Link } from "react-router-dom";

interface IReadPolicy {}

const ReadPolicy: React.FC<IReadPolicy> = () => {
  const { policyURI } = useRegistryDetailsContext();
  const path = getAttachmentPath(policyURI);
  return path ? (
    <Link className="self-center text-xl mb-8" to={path}>
      → Read the policy here ←
    </Link>
  ) : null;
};

export default ReadPolicy;
