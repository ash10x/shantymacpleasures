import { createHash, randomUUID } from "node:crypto";
import { getAdminSession } from "@/server/lib/adminSession";

export const runtime = "nodejs";

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const ALLOWED_CONTENT_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime", "video/ogg"]);
const ALLOWED_FORMATS = "mp4,webm,mov,ogg";
const CLOUDINARY_FOLDER = "shantymac";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return Response.json({ error: "Unauthorized." }, { status: 401 });

  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "dzwn2lwdz";
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!apiKey || !apiSecret) {
    return Response.json({ error: "Video uploads need CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET configured on the server." }, { status: 503 });
  }

  let details: { contentType?: unknown; size?: unknown };
  try {
    details = await request.json();
  } catch {
    return Response.json({ error: "Video details are invalid." }, { status: 400 });
  }
  if (typeof details.contentType !== "string" || !ALLOWED_CONTENT_TYPES.has(details.contentType)) {
    return Response.json({ error: "Use an MP4, WebM, MOV, or OGG video." }, { status: 415 });
  }
  if (typeof details.size !== "number" || !Number.isSafeInteger(details.size) || details.size < 1 || details.size > MAX_VIDEO_BYTES) {
    return Response.json({ error: "Video files must be between 1 byte and 50 MB." }, { status: 400 });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = randomUUID().replaceAll("-", "");
  const parameters = {
    allowed_formats: ALLOWED_FORMATS,
    folder: CLOUDINARY_FOLDER,
    public_id: publicId,
    timestamp: String(timestamp),
  };
  const signedParameters = Object.entries(parameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1").update(`${signedParameters}${apiSecret}`).digest("hex");

  return Response.json({
    apiKey,
    cloudName,
    folder: CLOUDINARY_FOLDER,
    publicId,
    timestamp,
    allowedFormats: ALLOWED_FORMATS,
    signature,
  });
}
