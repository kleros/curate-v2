// Ported from Court v2 web/src/utils/imageGuard.ts (reviewed); keep the two in step.
// Same setting as consts/index, read directly because that module imports build-generated files.
export const IPFS_GATEWAY: string = import.meta.env.REACT_APP_IPFS_GATEWAY || "https://cdn.kleros.link";

export interface ImageLimits {
  maxSide: number;
  maxPixels: number;
  maxBytes: number;
  maxFrames: number;
  headBytes: number;
}

export const LIMITS: ImageLimits = {
  maxSide: 8192,
  maxPixels: 50_000_000,
  maxBytes: 20_000_000,
  // Some decoders do per-frame work that grows faster than linearly, so frames are capped on their own too.
  maxFrames: 1000,
  headBytes: 65_536,
};

export type ImageFormat = "png" | "jpeg" | "gif" | "webp" | "svg";

export interface ImageInfo {
  format: ImageFormat;
  width: number;
  height: number;
  frames: number;
}

const GATEWAY_ORIGIN = new URL(IPFS_GATEWAY).origin;
const CID = /^(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,})$/;

export function toGatewayUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  let path = value.trim();
  if (path.startsWith("ipfs://")) path = "/ipfs/" + path.slice(7).replace(/[?#].*$/, "");
  else if (path.startsWith("ipfs/")) path = "/" + path;
  else if (/^https:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return null;
    }
  }
  if (path.startsWith("/ipfs/ipfs/")) path = path.slice(5);
  if (/%(?:2f|5c)/i.test(path)) return null;
  const match = /^\/ipfs\/([^/?#]+)(\/[^?#]*)?$/.exec(path);
  if (!match || !CID.test(match[1])) return null;
  const url = new URL(path, GATEWAY_ORIGIN);
  const segments = url.pathname.split("/");
  return url.origin === GATEWAY_ORIGIN && segments[1] === "ipfs" && segments[2] === match[1] ? url.href : null;
}

const u32 = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u32le = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCodePoint(...Array.from(b.subarray(i, i + n)));
const isTag = (b: Uint8Array, i: number, tag: string) =>
  b[i] === tag.codePointAt(0) &&
  b[i + 1] === tag.codePointAt(1) &&
  b[i + 2] === tag.codePointAt(2) &&
  b[i + 3] === tag.codePointAt(3);

function png(b: Uint8Array): ImageInfo | null {
  if (b.length < 24 || u32(b, 0) !== 0x89504e47 || ascii(b, 12, 4) !== "IHDR") return null;
  let frames = 0;
  for (let i = 8; i + 8 <= b.length; ) {
    if (isTag(b, i + 4, "acTL")) {
      if (frames || i + 12 > b.length || u32(b, i) !== 8 || u32(b, i + 8) === 0) return null;
      frames = u32(b, i + 8);
    }
    if (isTag(b, i + 4, "IDAT")) break;
    i += 12 + u32(b, i);
  }
  frames = Math.max(1, frames);
  return { format: "png", width: u32(b, 16), height: u32(b, 20), frames };
}

const isJpegFrameHeader = (m: number) => m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc;

// Walks markers as libjpeg does: bytes up to the next marker are skipped. Returns false on a malformed stream.
function walkJpeg(b: Uint8Array, visit: (_: number, __: number) => boolean): boolean {
  for (let i = 2; i + 3 < b.length; ) {
    if (b[i] !== 0xff || b[i + 1] === 0 || b[i + 1] === 0xff) {
      i++;
      continue;
    }
    const m = b[i + 1];
    if (m === 0xd9 || !visit(m, i)) return true;
    if (m >= 0x02 && m <= 0xbf) return false;
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
      i += 2;
      continue;
    }
    const length = (b[i + 2] << 8) | b[i + 3];
    if (length < 2) return false;
    i += 2 + length;
  }
  return true;
}

function jpeg(b: Uint8Array): ImageInfo | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let info: ImageInfo | null = null;
  const wellFormed = walkJpeg(b, (m, i) => {
    if (!isJpegFrameHeader(m)) return true;
    if (i + 9 <= b.length) {
      info = { format: "jpeg", height: (b[i + 5] << 8) | b[i + 6], width: (b[i + 7] << 8) | b[i + 8], frames: 1 };
    }
    return false;
  });
  return wellFormed ? info : null;
}

// Counts image descriptors by walking GIF blocks; a byte scan miscounts because 0x2C occurs inside LZW data.
function gif(b: Uint8Array): ImageInfo | null {
  if (b.length < 13 || !ascii(b, 0, 6).startsWith("GIF8")) return null;
  const skipSubBlocks = (start: number) => {
    let i = start;
    while (i < b.length && b[i] !== 0) i += b[i] + 1;
    return i + 1;
  };
  let i = 13 + (b[10] & 0x80 ? 3 << ((b[10] & 7) + 1) : 0);
  let frames = 0;
  let width = u16le(b, 6);
  let height = u16le(b, 8);
  while (i < b.length) {
    const block = b[i];
    if (block === 0x2c) {
      if (i + 10 > b.length) break;
      frames++;
      width = Math.max(width, u16le(b, i + 1) + u16le(b, i + 5));
      height = Math.max(height, u16le(b, i + 3) + u16le(b, i + 7));
      const packed = b[i + 9];
      i = skipSubBlocks(i + 11 + (packed & 0x80 ? 3 << ((packed & 7) + 1) : 0));
    } else if (block === 0x21) {
      if (b[i + 1] === 0xf9 && b[i + 2] !== 4) return null;
      if (b[i + 1] === 0xff && (b[i + 2] !== 11 || (i + 14 < b.length && b[i + 14] !== 3 && b[i + 14] !== 0)))
        return null;
      i = skipSubBlocks(i + 2);
    } else break;
  }
  return { format: "gif", width, height, frames: Math.max(1, frames) };
}

function webp(b: Uint8Array): ImageInfo | null {
  if (b.length < 30 || ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 4) !== "WEBP") return null;
  const kind = ascii(b, 12, 4);
  if (kind === "VP8X") {
    const frames = b[20] & 2 ? countWebpFrames(b) : 1;
    return { format: "webp", width: u24le(b, 24) + 1, height: u24le(b, 27) + 1, frames };
  }
  if (kind === "VP8L") {
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { format: "webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, frames: 1 };
  }
  if (kind === "VP8 ")
    return { format: "webp", width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff, frames: 1 };
  return null;
}

// An ANMF frame must hold an optional ALPH chunk and one VP8 or VP8L chunk that ends at the frame's end.
function isPlainWebpFrame(b: Uint8Array, start: number, end: number): boolean {
  let j = start;
  if (j + 8 <= end && isTag(b, j, "ALPH")) {
    const alphaSize = u32le(b, j + 4);
    j += 8 + alphaSize + (alphaSize & 1);
  }
  if (j + 8 > end || !(isTag(b, j, "VP8 ") || isTag(b, j, "VP8L"))) return false;
  const size = u32le(b, j + 4);
  const imageEnd = j + 8 + size;
  return imageEnd === end || imageEnd + (size & 1) === end;
}

// With `complete`, a frame that runs past the end of `b` is refused; otherwise `b` may be a cut head.
function countWebpFrames(b: Uint8Array, complete = false): number {
  let frames = 0;
  for (let i = 12; i + 8 <= b.length; ) {
    const size = u32le(b, i + 4);
    if (isTag(b, i, "ANMF")) {
      frames++;
      const cut = i + 8 + size > b.length;
      if (cut ? complete : !isPlainWebpFrame(b, i + 8 + 16, i + 8 + size)) return Infinity;
    }
    i += 8 + size + (size & 1);
  }
  return Math.max(1, frames);
}

function svg(b: Uint8Array): ImageInfo | null {
  const text = new TextDecoder().decode(b.subarray(0, 512)).trimStart().toLowerCase();
  return text.startsWith("<svg") || (text.startsWith("<?xml") && text.includes("<svg"))
    ? { format: "svg", width: 0, height: 0, frames: 1 }
    : null;
}

export function readImageSize(bytes: Uint8Array): ImageInfo | null {
  return png(bytes) ?? jpeg(bytes) ?? gif(bytes) ?? webp(bytes) ?? svg(bytes);
}

export function isAllowedSize(info: ImageInfo | null, limits: ImageLimits = LIMITS): boolean {
  if (!info) return false;
  if (info.format === "svg") return false;
  const { width, height, frames } = info;
  return (
    width > 0 &&
    height > 0 &&
    width <= limits.maxSide &&
    height <= limits.maxSide &&
    frames <= limits.maxFrames &&
    width * height * frames <= limits.maxPixels
  );
}

const concat = (chunks: Uint8Array[], total: number) => {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
};

const isGatewayUrl = (url: string) => toGatewayUrl(url) === url;
const isJpegStart = (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8;

// null: undecided, since a JPEG's size can sit past the head; false: refused.
function checkHead(head: Uint8Array, limits: ImageLimits): ImageInfo | null | false {
  const info = readImageSize(head);
  if (!info) return isJpegStart(head) ? null : false;
  return isAllowedSize(info, limits) ? info : false;
}

type Body = { bytes: Uint8Array; headInfo: ImageInfo | null };

async function readCapped(reader: ReadableStreamDefaultReader<Uint8Array>, limits: ImageLimits): Promise<Body | null> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let headInfo: ImageInfo | null = null;
  let headDone = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return { bytes: concat(chunks, total), headInfo };
    chunks.push(value);
    total += value.length;
    if (!headDone && total >= limits.headBytes) {
      headDone = true;
      const head = checkHead(concat(chunks, total).subarray(0, limits.headBytes), limits);
      if (head === false) return null;
      headInfo = head;
    }
    if (total > limits.maxBytes) return null;
  }
}

// Each scan is a full decode pass.
const MAX_JPEG_SCANS = 32;

function isPlainJpeg(b: Uint8Array): boolean {
  let frames = 0;
  let scans = 0;
  const wellFormed = walkJpeg(b, (m) => {
    if (isJpegFrameHeader(m)) frames++;
    if (m === 0xda) scans++;
    return frames <= 1 && scans <= MAX_JPEG_SCANS;
  });
  return wellFormed && frames === 1 && scans <= MAX_JPEG_SCANS;
}

function checkBody({ bytes, headInfo }: Body, limits: ImageLimits): ImageInfo | null {
  const info = readImageSize(bytes);
  if (!info || (headInfo && info.format !== headInfo.format)) return null;
  if (info.format === "webp" && countWebpFrames(bytes, true) === Infinity) return null;
  if (!isAllowedSize(info, limits) || bytes.length > limits.maxBytes) return null;
  return info.format !== "jpeg" || isPlainJpeg(bytes) ? info : null;
}

const FETCH_TIMEOUT_MS = 30_000;
const MAX_CONCURRENT_CHECKS = 4;
let runningChecks = 0;
const waitingChecks: (() => void)[] = [];

// Resolves true once a slot is free, or false if `signal` aborts first.
const acquireCheck = (signal?: AbortSignal) =>
  new Promise<boolean>((resolve) => {
    if (signal?.aborted) return resolve(false);
    if (runningChecks < MAX_CONCURRENT_CHECKS) {
      runningChecks++;
      return resolve(true);
    }
    const start = () => {
      signal?.removeEventListener("abort", cancel);
      runningChecks++;
      resolve(true);
    };
    const cancel = () => {
      const index = waitingChecks.indexOf(start);
      if (index >= 0) waitingChecks.splice(index, 1);
      resolve(false);
    };
    waitingChecks.push(start);
    signal?.addEventListener("abort", cancel, { once: true });
  });

const releaseCheck = () => {
  runningChecks--;
  waitingChecks.shift()?.();
};

const withTimeout = (signal?: AbortSignal) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener("abort", () => controller.abort(), { once: true });
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
};

// One plain GET, since Range is not CORS-safelisted on every host. Gateway content is fixed by its CID, so its URL is
// returned; other hosts get a blob: copy, which the caller revokes.
export async function loadCheckedImage(
  url: unknown,
  { limits = LIMITS, signal }: { limits?: ImageLimits; signal?: AbortSignal } = {}
): Promise<string | null> {
  if (typeof url !== "string" || !/^https:\/\//i.test(url)) return null;
  const gateway = isGatewayUrl(url);
  let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  if (!(await acquireCheck(signal))) return null;
  const timeout = withTimeout(signal);
  try {
    const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal: timeout.signal });
    if (!response.ok || !response.body) {
      response.body?.cancel().catch(() => undefined);
      return null;
    }
    reader = response.body.getReader();
    const body = await readCapped(reader, limits);
    if (!body) return null;
    reader = null;
    const info = checkBody(body, limits);
    if (!info) return null;
    return gateway ? url : URL.createObjectURL(new Blob([body.bytes], { type: `image/${info.format}` }));
  } catch {
    return null;
  } finally {
    releaseCheck();
    timeout.clear();
    reader?.cancel().catch(() => undefined);
  }
}

const DATA_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,([a-z0-9+/=\s]+)$/i;

const decodeBase64 = (base64: string) => {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.codePointAt(i) ?? 0;
  return bytes;
};

// Returns the data: URI when its decoded bytes pass the same checks as a fetched image, else null.
export function checkDataImage(value: unknown, limits: ImageLimits = LIMITS): string | null {
  if (typeof value !== "string" || value.length > limits.maxBytes * 1.4) return null;
  const match = DATA_IMAGE.exec(value.trim());
  if (!match) return null;
  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(match[2].replace(/\s/g, ""));
  } catch {
    return null;
  }
  return checkBody({ bytes, headInfo: null }, limits) ? match[0] : null;
}

// The URL to check for an image reference another user wrote: IPFS goes to the gateway, ar:// to arweave.net.
export function toImageUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const gateway = toGatewayUrl(trimmed);
  if (gateway) return gateway;
  if (trimmed.startsWith("ar://")) {
    const id = trimmed.slice(5);
    return /^[A-Za-z0-9_-]{43}$/.test(id) ? `https://arweave.net/${id}` : null;
  }
  return /^https:\/\//i.test(trimmed) ? trimmed : null;
}
