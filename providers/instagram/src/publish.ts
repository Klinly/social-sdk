import type {
  ConnectedAccount,
  CreatePostInput,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
  PublishResultItem,
} from "@social-sdk/types";
import { createError, createHttpClient } from "@social-sdk/utils";
import type { HttpClient } from "@social-sdk/utils";
import type { InstagramProviderConfig } from "./oauth.js";
import { resolveGraphBaseUrl } from "./oauth.js";

interface MediaContainerResponse {
  id: string;
}

interface PublishResponse {
  id: string;
}

/**
 * Instagram Graph API requires publicly accessible media URLs.
 * Local paths, buffers, and base64 are not supported for container creation.
 */
export function requirePublicMediaUrl(media: MediaItem, operation: string): string {
  if (typeof media.data !== "string") {
    throw createError({
      platform: "instagram",
      operation,
      code: "validation_error",
      message:
        "Instagram Graph API requires publicly accessible image/video URLs. Upload media to your CDN or storage first, then pass the HTTPS URL as media.data.",
      retryable: false,
      details: { mimeType: media.mimeType },
    });
  }

  const url = media.data.trim();
  if (!url.startsWith("https://") && !url.startsWith("http://")) {
    throw createError({
      platform: "instagram",
      operation,
      code: "validation_error",
      message:
        "Instagram Graph API requires a public HTTPS URL in media.data. Local file paths and relative URLs are not supported.",
      retryable: false,
      details: { data: url.slice(0, 120) },
    });
  }

  return url;
}

function isVideoMime(mimeType: string): boolean {
  return mimeType.startsWith("video/");
}

function createClient(config?: InstagramProviderConfig): HttpClient {
  return createHttpClient({
    baseUrl: config?.graphBaseUrl ?? resolveGraphBaseUrl(config?.graphVersion),
    platform: "instagram",
  });
}

function requireIgUserId(account: ConnectedAccount): string {
  const igUserId = account.tokens.metadata?.igUserId;
  if (!igUserId) {
    throw createError({
      platform: "instagram",
      operation: "publish",
      code: "configuration_error",
      message:
        "Missing igUserId in account token metadata. Reconnect the Instagram account.",
      retryable: false,
    });
  }
  return igUserId;
}

async function createMediaContainer(
  http: HttpClient,
  igUserId: string,
  accessToken: string,
  fields: Record<string, string>,
): Promise<MediaContainerResponse> {
  const body = new URLSearchParams({
    ...fields,
    access_token: accessToken,
  });

  const res = await http.request<MediaContainerResponse>(`/${igUserId}/media`, {
    method: "POST",
    body,
  });
  return res.data;
}

async function publishContainer(
  http: HttpClient,
  igUserId: string,
  accessToken: string,
  creationId: string,
): Promise<{ data: PublishResponse; raw: unknown; requestId?: string }> {
  const body = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });

  const res = await http.request<PublishResponse>(`/${igUserId}/media_publish`, {
    method: "POST",
    body,
  });
  return { data: res.data, raw: res.raw, requestId: res.requestId };
}

async function publishSingleMedia(
  http: HttpClient,
  igUserId: string,
  accessToken: string,
  media: MediaItem,
  caption?: string,
): Promise<{ postId: string; raw: unknown; requestId?: string }> {
  const url = requirePublicMediaUrl(media, "publish");
  const body: Record<string, string> = {};

  if (isVideoMime(media.mimeType)) {
    body.media_type = "VIDEO";
    body.video_url = url;
  } else {
    body.image_url = url;
  }

  if (caption) {
    body.caption = caption;
  }

  const container = await createMediaContainer(http, igUserId, accessToken, body);
  const published = await publishContainer(http, igUserId, accessToken, container.id);

  return {
    postId: published.data.id,
    raw: { container, publish: published.raw },
    requestId: published.requestId,
  };
}

async function publishCarousel(
  http: HttpClient,
  igUserId: string,
  accessToken: string,
  mediaItems: MediaItem[],
  caption?: string,
): Promise<{ postId: string; raw: unknown; requestId?: string }> {
  const childIds: string[] = [];

  for (const media of mediaItems) {
    const url = requirePublicMediaUrl(media, "publish");
    const body: Record<string, string> = {
      is_carousel_item: "true",
    };

    if (isVideoMime(media.mimeType)) {
      body.media_type = "VIDEO";
      body.video_url = url;
    } else {
      body.image_url = url;
    }

    const child = await createMediaContainer(http, igUserId, accessToken, body);
    childIds.push(child.id);
  }

  const carouselBody: Record<string, string> = {
    media_type: "CAROUSEL",
    children: childIds.join(","),
  };
  if (caption) {
    carouselBody.caption = caption;
  }

  const container = await createMediaContainer(http, igUserId, accessToken, carouselBody);
  const published = await publishContainer(http, igUserId, accessToken, container.id);

  return {
    postId: published.data.id,
    raw: { childIds, container, publish: published.raw },
    requestId: published.requestId,
  };
}

export async function publishInstagramPost(
  account: ConnectedAccount,
  input: Omit<CreatePostInput, "platforms">,
  config?: InstagramProviderConfig,
): Promise<PublishResultItem> {
  const started = Date.now();
  const igUserId = requireIgUserId(account);
  const http = createClient(config);
  const accessToken = account.tokens.accessToken;
  const media = input.media ?? [];

  if (media.length === 0 && !input.text) {
    throw createError({
      platform: "instagram",
      operation: "publish",
      code: "validation_error",
      message: "Instagram posts require text and/or at least one image or video URL.",
      retryable: false,
    });
  }

  if (media.length === 0) {
    throw createError({
      platform: "instagram",
      operation: "publish",
      code: "unsupported_capability",
      message: "Text-only Instagram posts are not supported via Graph API. Include at least one media URL.",
      retryable: false,
    });
  }

  if (media.length > 10) {
    throw createError({
      platform: "instagram",
      operation: "publish",
      code: "validation_error",
      message: "Instagram carousels support at most 10 media items.",
      retryable: false,
      details: { count: media.length },
    });
  }

  const caption = input.text?.slice(0, 2200);
  const result =
    media.length === 1
      ? await publishSingleMedia(http, igUserId, accessToken, media[0]!, caption)
      : await publishCarousel(http, igUserId, accessToken, media, caption);

  return {
    platform: "instagram",
    success: true,
    postId: result.postId,
    url: result.postId ? `https://www.instagram.com/p/${result.postId}/` : undefined,
    requestId: result.requestId,
    durationMs: Date.now() - started,
    raw: result.raw,
  };
}

export async function deleteInstagramPost(
  account: ConnectedAccount,
  input: DeletePostInput,
  config?: InstagramProviderConfig,
): Promise<DeletePostResult> {
  const http = createClient(config);

  try {
    const res = await http.request<{ success?: boolean; deleted?: boolean }>(
      `/${input.postId}`,
      {
        method: "DELETE",
        query: {
          access_token: account.tokens.accessToken,
        },
      },
    );

    return {
      success: true,
      platform: "instagram",
      postId: input.postId,
      raw: res.raw,
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      "platform" in error
    ) {
      return {
        success: false,
        platform: "instagram",
        postId: input.postId,
        error: error as DeletePostResult["error"],
        raw: (error as { raw?: unknown }).raw,
      };
    }

    throw error;
  }
}

export async function uploadInstagramMedia(
  account: ConnectedAccount,
  media: MediaItem,
  config?: InstagramProviderConfig,
): Promise<{ mediaId: string; url?: string; raw?: unknown }> {
  const igUserId = requireIgUserId(account);
  const http = createClient(config);
  const url = requirePublicMediaUrl(media, "upload");
  const body: Record<string, string> = {};

  if (isVideoMime(media.mimeType)) {
    body.media_type = "VIDEO";
    body.video_url = url;
  } else {
    body.image_url = url;
  }

  const container = await createMediaContainer(
    http,
    igUserId,
    account.tokens.accessToken,
    body,
  );

  return {
    mediaId: container.id,
    url,
    raw: container,
  };
}
