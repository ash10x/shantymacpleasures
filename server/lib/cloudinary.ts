import { createHash } from "node:crypto";

const CLOUDINARY_FOLDER = "shantymac";

/** Only return public IDs for images this application uploaded to its managed folder. */
export function getManagedProductImagePublicId(imageUrl: string): string | null {
  try {
    const url = new URL(imageUrl);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dzwn2lwdz";
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.search || url.hash) return null;

    const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (segments[0] !== cloudName || segments[1] !== "image" || segments[2] !== "upload") return null;

    const versionIndex = segments.findIndex((segment, index) => index > 2 && /^v\d+$/.test(segment));
    if (versionIndex < 0) return null;
    const assetPath = segments.slice(versionIndex + 1);
    if (assetPath.length < 2 || assetPath[0] !== CLOUDINARY_FOLDER) return null;

    const last = assetPath[assetPath.length - 1];
    assetPath[assetPath.length - 1] = last.replace(/\.(?:jpe?g|png|webp|avif)$/i, "");
    const publicId = assetPath.join("/");
    if (!publicId.startsWith(`${CLOUDINARY_FOLDER}/`) || publicId.includes("..")) return null;
    return publicId;
  } catch {
    return null;
  }
}

/** Delete a managed image via Cloudinary's signed destroy API. */
export function getManagedProductVideoPublicId(videoUrl: string): string | null {
  try {
    const url = new URL(videoUrl);
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dzwn2lwdz";
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || url.search || url.hash) return null;

    const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (segments[0] !== cloudName || segments[1] !== "video" || segments[2] !== "upload") return null;

    const versionIndex = segments.findIndex((segment, index) => index > 2 && /^v\d+$/.test(segment));
    if (versionIndex < 0) return null;
    const assetPath = segments.slice(versionIndex + 1);
    if (assetPath.length < 2 || assetPath[0] !== CLOUDINARY_FOLDER) return null;

    const last = assetPath[assetPath.length - 1];
    assetPath[assetPath.length - 1] = last.replace(/\.(?:mp4|webm|mov|ogg|m4v)$/i, "");
    const publicId = assetPath.join("/");
    if (!publicId.startsWith(`${CLOUDINARY_FOLDER}/`) || publicId.includes("..")) return null;
    return publicId;
  } catch {
    return null;
  }
}

export async function deleteManagedProductVideo(publicId: string): Promise<void> {
  if (!publicId.startsWith(`${CLOUDINARY_FOLDER}/`) || publicId.includes("..")) {
    throw new Error("Video is outside the managed Cloudinary folder.");
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dzwn2lwdz";
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("Cloudinary API credentials are not configured.");

  const timestamp = Math.floor(Date.now() / 1000);
  const parameters = `public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(`${parameters}${apiSecret}`).digest("hex");
  const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: apiKey, signature });
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/destroy`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { result?: string; error?: { message?: string } };
  if (!response.ok || (result.result !== "ok" && result.result !== "not found")) {
    throw new Error(result.error?.message || "Cloudinary could not delete the video.");
  }
}

export async function deleteManagedProductImage(publicId: string): Promise<void> {
  if (!publicId.startsWith(`${CLOUDINARY_FOLDER}/`) || publicId.includes("..")) {
    throw new Error("Image is outside the managed Cloudinary folder.");
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dzwn2lwdz";
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) throw new Error("Cloudinary API credentials are not configured.");

  const timestamp = Math.floor(Date.now() / 1000);
  const parameters = `public_id=${publicId}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(`${parameters}${apiSecret}`).digest("hex");
  const body = new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: apiKey, signature });
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({})) as { result?: string; error?: { message?: string } };
  if (!response.ok || (result.result !== "ok" && result.result !== "not found")) {
    throw new Error(result.error?.message || "Cloudinary could not delete the image.");
  }
}
