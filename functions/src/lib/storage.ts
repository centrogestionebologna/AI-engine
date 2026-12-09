import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { readFile, stat } from "node:fs/promises";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  STORAGE_ACCESS_KEY_ID,
  STORAGE_SECRET_ACCESS_KEY,
  env,
  requiredEnv,
} from "./env.js";

/**
 * Supabase Storage speaks the S3 protocol. The free plan needs no card.
 * Set STORAGE_ENDPOINT to https://<project-ref>.supabase.co/storage/v1/s3
 */
let cached: S3Client | null = null;

function client(): S3Client {
  if (cached) return cached;
  cached = new S3Client({
    region: env("STORAGE_REGION", "eu-central-1"),
    endpoint: requiredEnv("STORAGE_ENDPOINT"),
    forcePathStyle: true,
    credentials: {
      accessKeyId: STORAGE_ACCESS_KEY_ID.value(),
      secretAccessKey: STORAGE_SECRET_ACCESS_KEY.value(),
    },
  });
  return cached;
}

export function bucket(): string {
  return requiredEnv("STORAGE_BUCKET");
}

export async function presignPut(key: string, contentType: string, expiresIn: number): Promise<string> {
  return getSignedUrl(
    client(),
    new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }),
    { expiresIn },
  );
}

export async function presignGet(key: string, expiresIn: number): Promise<string> {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn });
}

export async function deleteObjects(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map(async (key) => {
      try {
        await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
      } catch (error) {
        console.error("storage_delete_failed", { key, message: (error as Error).message });
      }
    }),
  );
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    await client().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function downloadToFile(key: string, destination: string): Promise<void> {
  const result = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  if (!result.Body) throw new Error("Empty body from storage");
  await pipeline(result.Body as NodeJS.ReadableStream, createWriteStream(destination));
}

export async function uploadFile(key: string, filePath: string, contentType: string): Promise<number> {
  const body = await readFile(filePath);
  await client().send(
    new PutObjectCommand({
      Bucket: bucket(),
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "private, max-age=0",
    }),
  );
  return (await stat(filePath)).size;
}
