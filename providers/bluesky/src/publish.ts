import type {
  ConnectedAccount,
  CreatePostInput,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
  PublishResultItem,
  UploadResult,
} from "@social-sdk/types";
import { createError, createId } from "@social-sdk/utils";
import { BLUESKY_MAX_CHARACTERS, BLUESKY_MAX_IMAGES } from "./capabilities.js";
import {
  createSessionContext,
  getAccessJwt,
  getDid,
  xrpcPath,
  type BlueskyProviderConfig,
} from "./session.js";

interface BlobRef {
  $type: "blob";
  ref: { $link: string };
  mimeType: string;
  size: number;
}

interface UploadBlobResponse {
  blob: BlobRef;
}

interface CreateRecordResponse {
  uri: string;
  cid: string;
}

interface ImageEmbed {
  alt: string;
  image: BlobRef;
}

async function resolveMediaBytes(media: MediaItem): Promise<Uint8Array> {
  if (typeof media.data === "string") {
    if (media.data.startsWith("http://") || media.data.startsWith("https://")) {
      const res = await fetch(media.data);
      if (!res.ok) {
        throw createError({
          platform: "bluesky",
          operation: "publish.resolve_media",
          code: "media_upload_failed",
          message: `Failed to fetch media URL: HTTP ${res.status}`,
          status: res.status,
          retryable: res.status >= 500 || res.status === 429,
        });
      }
      return new Uint8Array(await res.arrayBuffer());
    }

    const { readFile } = await import("node:fs/promises");
    const buffer = await readFile(media.data);
    return new Uint8Array(buffer);
  }

  if (Buffer.isBuffer(media.data)) {
    return new Uint8Array(media.data);
  }

  return media.data;
}

function buildPostUrl(handle: string | undefined, uri: string): string | undefined {
  if (!handle) return undefined;
  const rkey = uri.split("/").pop();
  if (!rkey) return undefined;
  return `https://bsky.app/profile/${handle}/post/${rkey}`;
}

function parsePostRkey(postId: string): string {
  if (postId.startsWith("at://")) {
    const parts = postId.split("/");
    return parts[parts.length - 1] ?? postId;
  }
  return postId;
}

export function createBlueskyPublish(config: BlueskyProviderConfig = {}) {
  const ctx = createSessionContext(config);

  async function uploadBlob(
    account: ConnectedAccount,
    media: MediaItem,
  ): Promise<UploadResult> {
    const bytes = await resolveMediaBytes(media);
    const accessJwt = getAccessJwt(account);

    const res = await ctx.http.request<UploadBlobResponse>(
      xrpcPath("com.atproto.repo.uploadBlob"),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessJwt}`,
          "Content-Type": media.mimeType,
        },
        body: bytes,
      },
    );

    return {
      mediaId: res.data.blob.ref.$link,
      raw: res.data,
    };
  }

  async function publish(
    account: ConnectedAccount,
    input: Omit<CreatePostInput, "platforms">,
  ): Promise<PublishResultItem> {
    const started = Date.now();
    const correlationId = input.correlationId ?? createId("corr");

    try {
      const text = input.text ?? "";
      if (text.length > BLUESKY_MAX_CHARACTERS) {
        throw createError({
          platform: "bluesky",
          operation: "publish",
          code: "validation_error",
          message: `Post text exceeds Bluesky limit of ${BLUESKY_MAX_CHARACTERS} characters.`,
          retryable: false,
          correlationId,
          details: { length: text.length, maxCharacters: BLUESKY_MAX_CHARACTERS },
        });
      }

      const media = input.media ?? [];
      if (media.length > BLUESKY_MAX_IMAGES) {
        throw createError({
          platform: "bluesky",
          operation: "publish",
          code: "validation_error",
          message: `Bluesky supports at most ${BLUESKY_MAX_IMAGES} images per post.`,
          retryable: false,
          correlationId,
          details: { count: media.length, maxImages: BLUESKY_MAX_IMAGES },
        });
      }

      const images: ImageEmbed[] = [];
      for (const item of media) {
        const uploaded = await uploadBlob(account, item);
        const blob = (uploaded.raw as UploadBlobResponse).blob;
        images.push({
          alt: item.altText ?? "",
          image: blob,
        });
      }

      const record: Record<string, unknown> = {
        $type: "app.bsky.feed.post",
        text,
        createdAt: new Date().toISOString(),
      };

      if (images.length > 0) {
        record.embed = {
          $type: "app.bsky.embed.images",
          images,
        };
      }

      const accessJwt = getAccessJwt(account);
      const did = getDid(account);

      const res = await ctx.http.request<CreateRecordResponse>(
        xrpcPath("com.atproto.repo.createRecord"),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessJwt}`,
          },
          body: {
            repo: did,
            collection: "app.bsky.feed.post",
            record,
          },
          correlationId,
          idempotencyKey: input.idempotencyKey,
          timeoutMs: input.timeoutMs,
        },
      );

      const handle = account.tokens.metadata?.handle ?? account.username;

      return {
        platform: "bluesky",
        success: true,
        postId: res.data.uri,
        url: buildPostUrl(handle, res.data.uri),
        durationMs: Date.now() - started,
        requestId: res.requestId,
        retries: res.retries,
        raw: res.data,
      };
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && "platform" in error) {
        return {
          platform: "bluesky",
          success: false,
          error: error as PublishResultItem["error"],
          durationMs: Date.now() - started,
        };
      }

      return {
        platform: "bluesky",
        success: false,
        error: createError({
          platform: "bluesky",
          operation: "publish",
          code: "publish_failed",
          message: error instanceof Error ? error.message : "Failed to publish Bluesky post.",
          correlationId,
          raw: error,
        }),
        durationMs: Date.now() - started,
      };
    }
  }

  async function deletePost(
    account: ConnectedAccount,
    input: DeletePostInput,
  ): Promise<DeletePostResult> {
    try {
      const accessJwt = getAccessJwt(account);
      const did = getDid(account);
      const rkey = parsePostRkey(input.postId);

      const res = await ctx.http.request(
        xrpcPath("com.atproto.repo.deleteRecord"),
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessJwt}`,
          },
          body: {
            repo: did,
            collection: "app.bsky.feed.post",
            rkey,
          },
        },
      );

      return {
        success: true,
        platform: "bluesky",
        postId: input.postId,
        raw: res.data,
      };
    } catch (error) {
      return {
        success: false,
        platform: "bluesky",
        postId: input.postId,
        error:
          error && typeof error === "object" && "code" in error
            ? (error as DeletePostResult["error"])
            : createError({
                platform: "bluesky",
                operation: "delete",
                code: "provider_error",
                message: error instanceof Error ? error.message : "Failed to delete Bluesky post.",
                raw: error,
              }),
      };
    }
  }

  return {
    publish,
    delete: deletePost,
    upload: uploadBlob,
  };
}

export type BlueskyPublish = ReturnType<typeof createBlueskyPublish>;
