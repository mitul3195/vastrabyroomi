import "server-only";
import { fileViewUrl } from "./appwrite/mappers";
import { serverEnv } from "./env";

/**
 * Public URLs for product images. Appwrite mode serves straight from the storage bucket (product
 * image files carry a public read permission);
 * memory mode serves the in-process copy through /api/files/product-images/[id].
 */
export function productImageUrl(fileId: string): string {
  if (
    serverEnv.DATA_SOURCE === "appwrite" &&
    serverEnv.APPWRITE_ENDPOINT &&
    serverEnv.APPWRITE_PROJECT_ID
  ) {
    return fileViewUrl(
      {
        endpoint: serverEnv.APPWRITE_ENDPOINT,
        projectId: serverEnv.APPWRITE_PROJECT_ID,
        bucketId: serverEnv.APPWRITE_BUCKET_ID,
      },
      fileId,
    );
  }
  return `/api/files/product-images/${fileId}`;
}

/** Extract an uploaded file ID from either URL form (null for seed/static images). */
export function productImageFileId(url: string): string | null {
  return (
    /\/files\/([^/?]+)\/view/.exec(url)?.[1] ??
    /\/api\/files\/product-images\/([^/?]+)/.exec(url)?.[1] ??
    null
  );
}
