import React, { useState } from "react";
import { Copiable } from "@kleros/ui-components-library";
import Skeleton from "react-loading-skeleton";
import { RegistryDetails } from "context/RegistryDetailsContext";
import StatusDisplay from "../StatusDisplay";
import { DEFAULT_CHAIN, SUPPORTED_CHAINS } from "src/consts/chains";
import { isUndefined } from "src/utils";
import { DEFAULT_LIST_LOGO } from "src/consts";
import { getAttachmentPath, getIpfsUrl } from "utils/getIpfsUrl";
import { toImageUrl } from "utils/imageGuard";
import { useCheckedImage } from "hooks/useCheckedImage";
import { ImageNotPreviewedCard } from "components/ImageNotPreviewed";
import { shortenAddress } from "utils/shortenAddress";
import { Link } from "react-router-dom";
import clsx from "clsx";

interface ITopInfo
  extends Pick<
    RegistryDetails,
    "description" | "title" | "logoURI" | "status" | "disputed" | "id" | "latestRequestSubmissionTime"
  > {
  registryAddress: string;
}

const TopInfo: React.FC<ITopInfo> = ({
  id,
  title,
  description,
  logoURI,
  status,
  disputed,
  latestRequestSubmissionTime,
  registryAddress,
}) => {
  const defaultLogo = getIpfsUrl(DEFAULT_LIST_LOGO) ?? undefined;
  const { ref, status: logoStatus, src: logoSrc } = useCheckedImage(toImageUrl(logoURI));
  const [brokenSrc, setBrokenSrc] = useState<string>();
  const showDefault = logoStatus === "failed" || (logoSrc && logoSrc === brokenSrc);
  const notPreviewedValue =
    showDefault && typeof logoURI === "string" && logoURI.trim() !== "" && getIpfsUrl(logoURI) !== defaultLogo
      ? logoURI
      : undefined;
  const imageSrc = showDefault ? defaultLogo : logoSrc;
  const logoPath = getAttachmentPath(showDefault ? defaultLogo : logoURI);
  const logo = (
    <img
      className="object-contain mb-2 w-[125px] h-[125px]"
      src={imageSrc}
      onError={() => imageSrc !== defaultLogo && setBrokenSrc(imageSrc)}
      alt="List Img"
    />
  );
  return (
    <div className="flex flex-wrap justify-between gap-3 lg:flex-nowrap pb-3 pt-fluid-20-24 px-fluid-24-32">
      <div className="flex flex-col gap-y-fluid-8-16">
        <div className="flex flex-wrap items-center gap-4">
          <div ref={ref}>
            {isUndefined(logoURI) || logoStatus === "loading" ? (
              <Skeleton width={125} height={125} borderRadius="62.5px" className="mb-2" />
            ) : notPreviewedValue ? (
              <ImageNotPreviewedCard value={notPreviewedValue} className="w-[125px] min-h-[125px] mb-2" />
            ) : logoPath ? (
              <Link to={logoPath}>{logo}</Link>
            ) : (
              logo
            )}
          </div>
          {isUndefined(title) ? <Skeleton width={180} height={30} /> : <h1>{title}</h1>}
        </div>
        {isUndefined(description) ? (
          <Skeleton width="90%" height={21} />
        ) : (
          <p className="text-klerosUIComponentsSecondaryText">{description}</p>
        )}
      </div>
      <div
        className={clsx(
          "flex flex-row flex-wrap shrink gap-8 items-start pt-5",
          "lg:shrink-0 lg:gap-x-fluid-24-32-900 lg:gap-y-0"
        )}
      >
        {id !== "" ? (
          <Copiable
            copiableContent={id}
            info="Copy Registry Address"
            iconPlacement="left"
            tooltipProps={{
              small: true,
            }}
          >
            <a
              className="hover:underline leading-4"
              href={`${SUPPORTED_CHAINS[DEFAULT_CHAIN].blockExplorers?.default.url}/address/${id}`}
              target="_blank"
              rel="noreferrer"
            >
              {shortenAddress(id)}
            </a>
          </Copiable>
        ) : (
          <Skeleton width={80} height={16} />
        )}
        <StatusDisplay {...{ status, disputed, registryAddress, latestRequestSubmissionTime }} />
      </div>
    </div>
  );
};

export default TopInfo;
