import path from "node:path";
import { PutObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export function isS3Configured() {
  const hasBucket = Boolean(process.env.AWS_S3_BUCKET && process.env.AWS_REGION);
  const hasExplicit = Boolean(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
  const onAws = Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
  return hasBucket && (hasExplicit || onAws);
}

function getS3Client() {
  const config = { region: process.env.AWS_REGION || "ap-south-1" };
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    config.credentials = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    };
  }
  return new S3Client(config);
}

function getExtension(mimetype, originalname) {
  const ext = path.extname(originalname || "");
  if (ext) return ext.toLowerCase();
  if (mimetype === "image/png") return ".png";
  if (mimetype === "image/webp") return ".webp";
  return ".jpg";
}

export function isS3Key(value) {
  return typeof value === "string" && value.startsWith("ternigo-media/");
}

export async function uploadMediaObject({ segment, buffer, mimetype, originalname }) {
  if (!isS3Configured()) {
    throw new Error("S3 is not configured. Set AWS_S3_BUCKET, AWS_REGION, and credentials.");
  }
  const safeSegment = String(segment || "uploads")
    .replace(/[^a-z0-9/-]/gi, "-")
    .slice(0, 80);
  const key = `ternigo-media/${safeSegment}/${Date.now()}${getExtension(mimetype, originalname)}`;

  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return key;
}

export async function getMediaSignedUrl(objectKey, expiresIn = 604800) {
  if (!objectKey || !isS3Configured()) return null;
  if (!isS3Key(objectKey) && !objectKey.startsWith("http")) {
    return null;
  }
  if (objectKey.startsWith("http://") || objectKey.startsWith("https://")) {
    return objectKey;
  }

  const client = getS3Client();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET,
      Key: objectKey.replace(/^\/+/, ""),
    }),
    { expiresIn },
  );
}
