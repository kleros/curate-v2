import React from "react";
import { useRegistryDetailsContext } from "context/RegistryDetailsContext";
import { getAttachmentPath } from "utils/getIpfsUrl";
import { Link } from "react-router-dom";
import UnverifiedLink from "components/UnverifiedLink";

interface IReadPolicy {}

const ReadPolicy: React.FC<IReadPolicy> = () => {
  const { policyURI } = useRegistryDetailsContext();
  const path = getAttachmentPath(policyURI);
  return path ? (
    <Link className="self-center text-xl mb-8" to={path}>
      → Read the policy here ←
    </Link>
  ) : (
    <UnverifiedLink className="self-center text-xl mb-8" value={policyURI}>
      → Read the policy here ←
    </UnverifiedLink>
  );
};

export default ReadPolicy;
