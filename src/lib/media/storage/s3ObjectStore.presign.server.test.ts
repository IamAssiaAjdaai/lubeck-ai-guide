import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Real AWS SDK and presigner, no network: signing is local.
import { S3MediaObjectStore } from "@/lib/media/storage/s3ObjectStore.server";

const store = new S3MediaObjectStore({
  endpoint: "https://example-account.r2.cloudflarestorage.com",
  region: "auto",
  bucket: "citywalk-preview",
  accessKeyId: "test-access",
  secretAccessKey: "test-secret",
});

describe("S3MediaObjectStore presigned upload URL", () => {
  it("does not sign a body checksum the browser upload cannot match", async () => {
    const url = new URL(
      await store.createUploadUrl({
        objectKey: "media/asset/original.m4a",
        contentType: "audio/mp4",
        expiresInSeconds: 300,
      }),
    );

    const parameters = [...url.searchParams.keys()].map((key) => key.toLowerCase());
    expect(parameters).toContain("x-amz-signature");
    expect(parameters.filter((key) => key.startsWith("x-amz-checksum-"))).toEqual([]);
    expect(parameters).not.toContain("x-amz-sdk-checksum-algorithm");
    expect(url.pathname).toBe("/citywalk-preview/media/asset/original.m4a");
    expect(url.toString()).not.toContain("test-secret");
  });
});
