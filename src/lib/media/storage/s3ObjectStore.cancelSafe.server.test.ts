import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { extractAudioDurationSeconds } from "@/lib/media/audioMetadata.server";
import { cancelSafeStream } from "@/lib/media/storage/s3ObjectStore.server";
import type { MediaObjectStore } from "@/lib/media/storage/types";

const WORKER_CANCEL_ERROR =
  "Cannot set property socket of #<IncomingMessage> which has only a getter";

/**
 * A body like the SDK's under the Workers runtime: it only signals its end
 * when read past the last byte, so it is still open when a parser that knows
 * the size stops, and cancelling it throws.
 */
function workerLikeBody(bytes: Uint8Array, chunkSize = 4096): ReadableStream<Uint8Array> {
  let offset = 0;
  return new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (offset >= bytes.byteLength) {
          controller.close();
          return;
        }
        controller.enqueue(bytes.slice(offset, offset + chunkSize));
        offset += chunkSize;
      },
      cancel() {
        throw new TypeError(WORKER_CANCEL_ERROR);
      },
    },
    { highWaterMark: 0 },
  );
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) chunks.push(chunk);
  return Uint8Array.from(chunks.flatMap((chunk) => [...chunk]));
}

function storeReturning(body: () => ReadableStream<Uint8Array>): MediaObjectStore {
  return {
    readObject: async () => ({ body: body() }),
  } as unknown as MediaObjectStore;
}

describe("cancelSafeStream", () => {
  it("passes every chunk through unchanged", async () => {
    const bytes = Uint8Array.from({ length: 10_000 }, (_, index) => index % 251);
    await expect(readAll(cancelSafeStream(workerLikeBody(bytes)))).resolves.toEqual(bytes);
  });

  it("still reports read errors", async () => {
    const failing = new ReadableStream<Uint8Array>({
      pull() {
        throw new Error("storage read failed");
      },
    });
    await expect(readAll(cancelSafeStream(failing))).rejects.toThrow("storage read failed");
  });

  it("resolves cancel when the source's cancel throws", async () => {
    const stream = cancelSafeStream(workerLikeBody(new Uint8Array(8)));
    await expect(stream.cancel("reader done")).resolves.toBeUndefined();
  });
});

describe("audio duration from a Worker-like S3 body", () => {
  it("keeps the parsed duration when cancelling the body throws", async () => {
    const bytes = new Uint8Array(
      await readFile(resolve(process.cwd(), "public/audio/holstentor-de.mp3")),
    );
    const input = { objectKey: "media/test/story-de.mp3", mimeType: "audio/mpeg", sizeBytes: bytes.byteLength };

    // The failure seen under the local Workers runtime, reproduced in Node.
    await expect(
      extractAudioDurationSeconds({ ...input, store: storeReturning(() => workerLikeBody(bytes)) }),
    ).resolves.toBeUndefined();

    await expect(
      extractAudioDurationSeconds({
        ...input,
        store: storeReturning(() => cancelSafeStream(workerLikeBody(bytes))),
      }),
    ).resolves.toBeCloseTo(72.744, 3);
  });
});
