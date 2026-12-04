import { useEffect, useState } from "react";
import { loadCheckedImage } from "utils/imageGuard";

export type CheckedImageStatus = "loading" | "ready" | "failed";

const useNearScreen = (element: Element | null) => {
  const [near, setNear] = useState(typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (near || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: "200px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, near]);

  return near;
};

const revoke = (src: string | null) => {
  if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
};

type SharedCheck = { result: Promise<string | null>; controller: AbortController; users: number };

// One check per URL, shared by every component showing it, so a repeated image is downloaded and kept once.
const sharedChecks = new Map<string, SharedCheck>();

const acquireCheck = (url: string): Promise<string | null> => {
  let check = sharedChecks.get(url);
  if (!check) {
    const controller = new AbortController();
    check = { result: loadCheckedImage(url, { signal: controller.signal }), controller, users: 0 };
    sharedChecks.set(url, check);
  }
  check.users++;
  return check.result;
};

const releaseCheck = (url: string) => {
  const check = sharedChecks.get(url);
  if (!check || --check.users > 0) return;
  sharedChecks.delete(url);
  check.controller.abort();
  check.result.then(revoke, () => undefined);
};

/**
 * Runs an https image through `loadCheckedImage` once the element given to `ref` is within 200px of the viewport.
 * The check is shared per URL; the last user to unmount or change URL aborts it and revokes its blob.
 */
export const useCheckedImage = (url: string | null | undefined) => {
  const [element, setElement] = useState<Element | null>(null);
  const near = useNearScreen(element);
  const [result, setResult] = useState<{ url: string; src: string | null } | null>(null);

  useEffect(() => {
    if (!url || !near) return;
    let active = true;
    acquireCheck(url)
      .then((src) => {
        if (active) setResult({ url, src });
      })
      .catch(() => {
        if (active) setResult({ url, src: null });
      });
    return () => {
      active = false;
      releaseCheck(url);
      // The blob may be revoked once released, so it must not be served if this URL comes back.
      setResult((prev) => (prev?.url === url ? null : prev));
    };
  }, [url, near]);

  let status: CheckedImageStatus = "loading";
  if (!url) status = "failed";
  else if (result?.url === url) status = result.src ? "ready" : "failed";

  const src = status === "ready" && result?.src ? result.src : undefined;
  return { ref: setElement, status, src };
};
