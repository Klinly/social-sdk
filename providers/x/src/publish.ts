import { readFile } from "node:fs/promises";
import type {
  ConnectedAccount,
  CreatePostInput,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
  PublishResultItem,
  UploadResult,
} from "@social-sdk/types";
import { isSocialError } from "@social-sdk/types";
import { createError } from "@social-sdk/utils";
import {
  createXApiClient,
  createXUploadClient,
  getAccessToken,
  getTweetUrl,
} from "./client.js";
import {
  X_CHUNK_SIZE_BYTES,
  X_SIMPLE_UPLOAD_MAX_BYTES,
  type ResolvedXConfig,
} from "./config.js";

interface MediaUploadResponse {
  media_id: number;
  media_id_string: string;
  size?: number;
  expires_after_secs?: number;
  processing_info?: {
    state: "pending" | "in_progress" | "succeeded" | "failed";
    check_after_secs?: number;
    progress_percent?: number;
    error?: { message?: string; code?: number };
  };
}

interface TweetCreateResponse {
  data: {
    id: string;
    text: string;
  };
}

interface TweetDeleteResponse {
  data: {
    deleted: boolean;
  };
}

async function resolveMediaBytes(data: MediaItem["data"]): Promise<Uint8Array> {
  if (typeof data === "string") {
    if (data.startsWith("http://") || data.startsWith("https://")) {
      const res = await fetch(data);
      if (!res.ok) {
        throw createError({
          platform: "x",
          operation: "media.resolve",
          code: "media_upload_failed",
          message: `Failed to fetch media from URL: HTTP ${res.status}`,
          status: res.status,
          retryable: res.status >= 500 || res.status === 429,
        });
      }
      return new Uint8Array(await res.arrayBuffer());
    }

    const buf = await readFile(data);
    return new Uint8Array(buf);
  }

  if (Buffer.isBuffer(data)) {
    return new Uint8Array(data);
  }

  return data;
}

function isVideoMimeType(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

async function waitForMediaProcessing(
  accessToken: string,
  config: ResolvedXConfig,
  mediaId: string,
  checkAfterSecs = 5,
): Promise<void> {
  const http = createXUploadClient(accessToken);
  const maxAttempts = 60;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, checkAfterSecs * 1000));

    const res = await http.request<MediaUploadResponse>(
      `${config.uploadBaseUrl}/media/upload.json`,
      {
        method: "GET",
        query: {
          command: "STATUS",
          media_id: mediaId,
        },
      },
    );

    const state = res.data.processing_info?.state;
    if (state === "succeeded" || !state) {
      return;
    }

    if (state === "failed") {
      throw createError({
        platform: "x",
        operation: "media.process",
        code: "media_upload_failed",
        message:
          res.data.processing_info?.error?.message ??
          "X media processing failed.",
        retryable: false,
        raw: res.data,
      });
    }

    checkAfterSecs = res.data.processing_info?.check_after_secs ?? checkAfterSecs;
  }

  throw createError({
    platform: "x",
    operation: "media.process",
    code: "timeout",
    message: "Timed out waiting for X media processing.",
    retryable: true,
  });
}

async function uploadMediaSimple(
  accessToken: string,
  media: MediaItem,
  bytes: Uint8Array,
  config: ResolvedXConfig,
): Promise<UploadResult> {
  const http = createXUploadClient(accessToken);
  const formData = new FormData();
  const blob = new Blob([Buffer.from(bytes)], { type: media.mimeType });
  formData.append("media", blob, media.filename ?? "media");

  const res = await http.request<MediaUploadResponse>(
    `${config.uploadBaseUrl}/media/upload.json`,
    {
      method: "POST",
      body: formData,
    },
  );

  return {
    mediaId: res.data.media_id_string,
    raw: res.data,
  };
}

async function uploadMediaChunked(
  accessToken: string,
  media: MediaItem,
  bytes: Uint8Array,
  config: ResolvedXConfig,
): Promise<UploadResult> {
  const http = createXUploadClient(accessToken);
  const mediaCategory = isVideoMimeType(media.mimeType) ? "tweet_video" : "tweet_image";

  const initBody = new URLSearchParams({
    command: "INIT",
    total_bytes: String(bytes.length),
    media_type: media.mimeType,
    media_category: mediaCategory,
  });

  const initRes = await http.request<MediaUploadResponse>(
    `${config.uploadBaseUrl}/media/upload.json`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: initBody,
    },
  );

  const mediaId = initRes.data.media_id_string;
  let segmentIndex = 0;

  for (let offset = 0; offset < bytes.length; offset += X_CHUNK_SIZE_BYTES) {
    const chunk = bytes.slice(offset, offset + X_CHUNK_SIZE_BYTES);
    const formData = new FormData();
    formData.append("command", "APPEND");
    formData.append("media_id", mediaId);
    formData.append("segment_index", String(segmentIndex));
    formData.append("media", new Blob([Buffer.from(chunk)]), "chunk");

    await http.request(`${config.uploadBaseUrl}/media/upload.json`, {
      method: "POST",
      body: formData,
    });

    segmentIndex++;
  }

  const finalizeBody = new URLSearchParams({
    command: "FINALIZE",
    media_id: mediaId,
  });

  const finalizeRes = await http.request<MediaUploadResponse>(
    `${config.uploadBaseUrl}/media/upload.json`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: finalizeBody,
    },
  );

  if (finalizeRes.data.processing_info?.state === "pending") {
    await waitForMediaProcessing(
      accessToken,
      config,
      mediaId,
      finalizeRes.data.processing_info.check_after_secs ?? 5,
    );
  }

  return {
    mediaId,
    raw: finalizeRes.data,
  };
}

export async function uploadXMedia(
  account: ConnectedAccount,
  media: MediaItem,
  config: ResolvedXConfig,
): Promise<UploadResult> {
  const accessToken = getAccessToken(account);
  const bytes = await resolveMediaBytes(media.data);
  const useChunked =
    isVideoMimeType(media.mimeType) || bytes.length > X_SIMPLE_UPLOAD_MAX_BYTES;

  if (useChunked) {
    return uploadMediaChunked(accessToken, media, bytes, config);
  }

  return uploadMediaSimple(accessToken, media, bytes, config);
}

export async function publishXTweet(
  account: ConnectedAccount,
  input: Omit<CreatePostInput, "platforms">,
  config: ResolvedXConfig,
): Promise<PublishResultItem> {
  const started = Date.now();

  try {
    const http = createXApiClient(getAccessToken(account), config);
    const mediaIds: string[] = [];

    if (input.media?.length) {
      for (const item of input.media) {
        const uploaded = await uploadXMedia(account, item, config);
        mediaIds.push(uploaded.mediaId);
      }
    }

    const payload: Record<string, unknown> = {};
    if (input.text !== undefined) {
      payload.text = input.text;
    }
    if (mediaIds.length > 0) {
      payload.media = { media_ids: mediaIds };
    }

    const res = await http.request<TweetCreateResponse>("tweets", {
      method: "POST",
      body: payload,
      correlationId: input.correlationId,
      timeoutMs: input.timeoutMs,
      idempotencyKey: input.idempotencyKey,
    });

    const tweetId = res.data.data.id;

    return {
      platform: "x",
      success: true,
      postId: tweetId,
      url: getTweetUrl(account.username, tweetId),
      requestId: res.requestId,
      durationMs: Date.now() - started,
      raw: res.data,
      retries: res.retries,
    };
  } catch (error) {
    return {
      platform: "x",
      success: false,
      error: isSocialError(error)
        ? error
        : createError({
            platform: "x",
            operation: "publish",
            code: "publish_failed",
            message: error instanceof Error ? error.message : "Failed to publish tweet.",
            raw: error,
          }),
      durationMs: Date.now() - started,
    };
  }
}

export async function deleteXTweet(
  account: ConnectedAccount,
  input: DeletePostInput,
  config: ResolvedXConfig,
): Promise<DeletePostResult> {
  try {
    const http = createXApiClient(getAccessToken(account), config);
    const res = await http.request<TweetDeleteResponse>(`tweets/${input.postId}`, {
      method: "DELETE",
    });

    return {
      success: res.data.data.deleted,
      platform: "x",
      postId: input.postId,
      raw: res.data,
    };
  } catch (error) {
    return {
      success: false,
      platform: "x",
      postId: input.postId,
      error: isSocialError(error)
        ? error
        : createError({
            platform: "x",
            operation: "delete",
            code: "provider_error",
            message: error instanceof Error ? error.message : "Failed to delete tweet.",
            raw: error,
          }),
    };
  }
}
