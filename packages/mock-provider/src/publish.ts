import type {
  ConnectedAccount,
  CreatePostInput,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
  PublishResultItem,
  UploadResult,
} from "@social-sdk/types";
import { createError, sleep } from "@social-sdk/utils";
import { MOCK_PLATFORM_ID } from "./capabilities.js";
import {
  applyScenarios,
  type ScenarioFlags,
  type ScenarioOperation,
} from "./scenarios.js";
import {
  findPostByIdempotencyKey,
  type MockPost,
  type MockStore,
  type PublishInput,
} from "./store.js";

const MOCK_POST_HOST = "http://127.0.0.1:0";

export interface MockPublishDeps {
  store: MockStore;
  latencyMs?: number;
  failPublish?: boolean | ((input: PublishInput) => boolean);
  getScenarioFlags?: () => Promise<ScenarioFlags>;
}

export function createMockPublish(deps: MockPublishDeps) {
  const { store, latencyMs = 0, failPublish = false, getScenarioFlags } = deps;

  async function delay(): Promise<void> {
    if (latencyMs > 0) await sleep(latencyMs);
  }

  async function inject(operation: ScenarioOperation): Promise<void> {
    if (!getScenarioFlags) return;
    const flags = await getScenarioFlags();
    await applyScenarios({ flags, operation, platform: MOCK_PLATFORM_ID });
  }

  function shouldFail(input: PublishInput): boolean {
    if (typeof failPublish === "function") return failPublish(input);
    return failPublish;
  }

  async function publish(
    account: ConnectedAccount,
    input: PublishInput,
  ): Promise<PublishResultItem> {
    const started = Date.now();
    await delay();
    await inject("publish");

    if (shouldFail(input)) {
      const error = createError({
        platform: MOCK_PLATFORM_ID,
        operation: "publish",
        code: "publish_failed",
        message: "Mock publish failure (failPublish option enabled).",
        retryable: false,
        correlationId: input.correlationId,
      });
      return {
        platform: MOCK_PLATFORM_ID,
        success: false,
        error,
        durationMs: Date.now() - started,
      };
    }

    if (input.idempotencyKey) {
      const existing = await findPostByIdempotencyKey(store, input.idempotencyKey);
      if (existing) {
        return {
          platform: MOCK_PLATFORM_ID,
          success: true,
          postId: existing.id,
          url: existing.url,
          durationMs: Date.now() - started,
          requestId: store.nextId("req"),
          raw: { duplicate: true, post: existing },
        };
      }
    }

    const postId = store.nextId("post");
    const url = `${MOCK_POST_HOST}/mock/posts/${postId}`;
    const post: MockPost = {
      id: postId,
      accountId: account.id,
      externalAccountId: account.externalId,
      text: input.text,
      media: input.media,
      link: input.link,
      idempotencyKey: input.idempotencyKey,
      correlationId: input.correlationId,
      createdAt: Date.now(),
      url,
    };

    await store.savePost(post);
    await store.setAnalytics({
      postId,
      impressions: Math.floor(store.random() * 900) + 100,
      likes: 0,
      comments: 0,
      shares: 0,
      clicks: 0,
      recordedAt: Date.now(),
    });

    return {
      platform: MOCK_PLATFORM_ID,
      success: true,
      postId,
      url,
      durationMs: Date.now() - started,
      requestId: store.nextId("req"),
      raw: { post },
    };
  }

  async function deletePost(
    account: ConnectedAccount,
    input: DeletePostInput,
  ): Promise<DeletePostResult> {
    await delay();
    await inject("delete");

    const post = await store.getPost(input.postId);
    if (!post) {
      return {
        success: false,
        platform: MOCK_PLATFORM_ID,
        postId: input.postId,
        error: createError({
          platform: MOCK_PLATFORM_ID,
          operation: "delete",
          code: "not_found",
          message: `Post not found: ${input.postId}`,
          retryable: false,
        }),
      };
    }

    if (post.accountId !== account.id) {
      return {
        success: false,
        platform: MOCK_PLATFORM_ID,
        postId: input.postId,
        error: createError({
          platform: MOCK_PLATFORM_ID,
          operation: "delete",
          code: "missing_permission",
          message: "Cannot delete a post owned by another account.",
          retryable: false,
        }),
      };
    }

    await store.deletePost(input.postId);
    return {
      success: true,
      platform: MOCK_PLATFORM_ID,
      postId: input.postId,
      raw: { deletedAt: Date.now() },
    };
  }

  async function upload(account: ConnectedAccount, media: MediaItem): Promise<UploadResult> {
    await delay();
    await inject("upload");

    const mediaId = store.nextId("media");
    const url = `${MOCK_POST_HOST}/mock/media/${mediaId}`;

    await store.saveMedia({
      id: mediaId,
      accountId: account.id,
      mimeType: media.mimeType,
      filename: media.filename,
      altText: media.altText,
      url,
      createdAt: Date.now(),
    });

    return { mediaId, url, raw: { accountId: account.id, mimeType: media.mimeType } };
  }

  return { publish, deletePost, upload };
}

export type MockPublish = ReturnType<typeof createMockPublish>;

export type { PublishInput };
