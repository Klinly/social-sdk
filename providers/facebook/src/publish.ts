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
import type { FacebookProviderConfig } from "./oauth.js";
import { resolveGraphBaseUrl } from "./oauth.js";

interface FeedResponse {
  id: string;
}

interface PhotoResponse {
  id: string;
  post_id?: string;
}

function createClient(config?: FacebookProviderConfig): HttpClient {
  return createHttpClient({
    baseUrl: config?.graphBaseUrl ?? resolveGraphBaseUrl(config?.graphVersion),
    platform: "facebook",
  });
}

function requirePageId(account: ConnectedAccount): string {
  const pageId = account.tokens.metadata?.pageId ?? account.externalId;
  if (!pageId) {
    throw createError({
      platform: "facebook",
      operation: "publish",
      code: "configuration_error",
      message: "Missing pageId in account token metadata. Reconnect the Facebook Page.",
      retryable: false,
    });
  }
  return pageId;
}

function requirePublicMediaUrl(media: MediaItem, operation: string): string {
  if (typeof media.data !== "string") {
    throw createError({
      platform: "facebook",
      operation,
      code: "validation_error",
      message:
        "Facebook photo posts require a public HTTPS URL in media.data. Upload media to your CDN first.",
      retryable: false,
      details: { mimeType: media.mimeType },
    });
  }

  const url = media.data.trim();
  if (!url.startsWith("https://") && !url.startsWith("http://")) {
    throw createError({
      platform: "facebook",
      operation,
      code: "validation_error",
      message: "Facebook photo posts require a public URL in media.data.",
      retryable: false,
    });
  }

  return url;
}

async function publishTextPost(
  http: HttpClient,
  pageId: string,
  accessToken: string,
  message?: string,
  link?: string,
): Promise<{ postId: string; raw: unknown; requestId?: string }> {
  const body = new URLSearchParams({ access_token: accessToken });
  if (message) body.set("message", message.slice(0, 63206));
  if (link) body.set("link", link);

  const res = await http.request<FeedResponse>(`/${pageId}/feed`, {
    method: "POST",
    body,
  });

  return { postId: res.data.id, raw: res.raw, requestId: res.requestId };
}

async function publishPhotoPost(
  http: HttpClient,
  pageId: string,
  accessToken: string,
  media: MediaItem,
  message?: string,
): Promise<{ postId: string; raw: unknown; requestId?: string }> {
  const url = requirePublicMediaUrl(media, "publish");
  const body = new URLSearchParams({
    access_token: accessToken,
    url,
  });
  if (message) body.set("caption", message.slice(0, 63206));

  const res = await http.request<PhotoResponse>(`/${pageId}/photos`, {
    method: "POST",
    body,
  });

  return {
    postId: res.data.post_id ?? res.data.id,
    raw: res.raw,
    requestId: res.requestId,
  };
}

async function publishMultiPhotoPost(
  http: HttpClient,
  pageId: string,
  accessToken: string,
  mediaItems: MediaItem[],
  message?: string,
): Promise<{ postId: string; raw: unknown; requestId?: string }> {
  const photoIds: string[] = [];

  for (const media of mediaItems) {
    const url = requirePublicMediaUrl(media, "publish");
    const body = new URLSearchParams({
      access_token: accessToken,
      url,
      published: "false",
    });

    const res = await http.request<PhotoResponse>(`/${pageId}/photos`, {
      method: "POST",
      body,
    });
    photoIds.push(res.data.id);
  }

  const body = new URLSearchParams({ access_token: accessToken });
  if (message) body.set("message", message.slice(0, 63206));
  photoIds.forEach((id, index) => {
    body.set(`attached_media[${index}]`, JSON.stringify({ media_fbid: id }));
  });

  const res = await http.request<FeedResponse>(`/${pageId}/feed`, {
    method: "POST",
    body,
  });

  return {
    postId: res.data.id,
    raw: { photoIds, feed: res.raw },
    requestId: res.requestId,
  };
}

export async function publishFacebookPost(
  account: ConnectedAccount,
  input: Omit<CreatePostInput, "platforms">,
  config?: FacebookProviderConfig,
): Promise<PublishResultItem> {
  const started = Date.now();
  const pageId = requirePageId(account);
  const http = createClient(config);
  const accessToken = account.tokens.accessToken;
  const media = input.media ?? [];
  const message = input.text;
  const link = input.link?.url;

  if (!message && media.length === 0 && !link) {
    throw createError({
      platform: "facebook",
      operation: "publish",
      code: "validation_error",
      message: "Facebook posts require text, a link, and/or at least one image URL.",
      retryable: false,
    });
  }

  if (media.length > 10) {
    throw createError({
      platform: "facebook",
      operation: "publish",
      code: "validation_error",
      message: "Facebook posts support at most 10 images.",
      retryable: false,
      details: { count: media.length },
    });
  }

  let result: { postId: string; raw: unknown; requestId?: string };

  if (media.length === 0) {
    result = await publishTextPost(http, pageId, accessToken, message, link);
  } else if (media.length === 1) {
    result = await publishPhotoPost(http, pageId, accessToken, media[0]!, message);
  } else {
    result = await publishMultiPhotoPost(http, pageId, accessToken, media, message);
  }

  return {
    platform: "facebook",
    success: true,
    postId: result.postId,
    url: result.postId
      ? `https://www.facebook.com/${result.postId.replace("_", "/posts/")}`
      : undefined,
    requestId: result.requestId,
    durationMs: Date.now() - started,
    raw: result.raw,
  };
}

export async function deleteFacebookPost(
  account: ConnectedAccount,
  input: DeletePostInput,
  config?: FacebookProviderConfig,
): Promise<DeletePostResult> {
  const http = createClient(config);

  try {
    const res = await http.request<{ success?: boolean }>(`/${input.postId}`, {
      method: "DELETE",
      query: {
        access_token: account.tokens.accessToken,
      },
    });

    return {
      success: res.data.success !== false,
      platform: "facebook",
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
        platform: "facebook",
        postId: input.postId,
        error: error as DeletePostResult["error"],
        raw: (error as { raw?: unknown }).raw,
      };
    }

    throw error;
  }
}

export async function uploadFacebookMedia(
  account: ConnectedAccount,
  media: MediaItem,
  config?: FacebookProviderConfig,
): Promise<{ mediaId: string; url?: string; raw?: unknown }> {
  const pageId = requirePageId(account);
  const http = createClient(config);
  const url = requirePublicMediaUrl(media, "upload");

  const res = await http.request<PhotoResponse>(`/${pageId}/photos`, {
    method: "POST",
    body: new URLSearchParams({
      access_token: account.tokens.accessToken,
      url,
      published: "false",
    }),
  });

  return {
    mediaId: res.data.id,
    url,
    raw: res.raw,
  };
}
