import type {
  ConnectedAccount,
  CreatePostInput,
  DeletePostInput,
  DeletePostResult,
  MediaItem,
  PlatformCapabilities,
  PublishResultItem,
  SocialProvider,
  UploadResult,
} from "@social-sdk/types";
import { createMockAnalytics } from "./analytics.js";
import { createMockCapabilities, MOCK_PLATFORM_ID } from "./capabilities.js";
import { createMockOAuth } from "./oauth.js";
import { createMockPublish, type PublishInput } from "./publish.js";
import {
  applyScenarios,
  mergeRuntimeScenarios,
  type ScenariosInput,
} from "./scenarios.js";
import {
  createMockStore,
  type MockAnalytics,
  type MockComment,
  type MockPost,
  type MockStore,
  type MockStoreOptions,
  type MockUser,
  type MockWebhook,
} from "./store.js";
import { createMockWebhooks } from "./webhooks.js";

export interface MockProviderOptions extends MockStoreOptions {
  latencyMs?: number;
  failPublish?: boolean | ((input: PublishInput) => boolean);
  /**
   * Failure scenarios — global flags and/or per-platform overrides.
   * Also reads `.social-sdk/scenarios.json` under `cwd` (default: process.cwd()).
   */
  scenarios?: ScenariosInput;
  /** Working directory for `.social-sdk/scenarios.json` (default: process.cwd()). */
  cwd?: string;
}

export interface MockProvider extends SocialProvider {
  /** Underlying data store (memory or filesystem-backed). */
  readonly store: MockStore;

  getPosts(): Promise<MockPost[]>;
  getComments(postId?: string): Promise<MockComment[]>;
  getWebhooks(): Promise<MockWebhook[]>;
  getAnalytics(postId?: string): Promise<MockAnalytics[]>;
  getUsers(): Promise<MockUser[]>;
  reset(): Promise<void>;
  emitWebhook(event: string, payload?: unknown): Promise<MockWebhook>;
  addComment(postId: string, text: string, authorId?: string): Promise<MockComment>;
}

export function createMockProvider(options: MockProviderOptions = {}): MockProvider {
  const store = createMockStore({
    directory: options.directory,
    seed: options.seed,
  });

  const cwd = options.cwd ?? process.cwd();

  async function getScenarioFlags() {
    return mergeRuntimeScenarios({
      cwd,
      scenarios: options.scenarios,
      platform: MOCK_PLATFORM_ID,
    });
  }

  const oauth = createMockOAuth({
    store,
    latencyMs: options.latencyMs,
    getScenarioFlags,
  });
  const publishApi = createMockPublish({
    store,
    latencyMs: options.latencyMs,
    failPublish: options.failPublish,
    getScenarioFlags,
  });
  const webhooks = createMockWebhooks(store);
  const analytics = createMockAnalytics(store);

  const provider: MockProvider = {
    id: MOCK_PLATFORM_ID,
    name: "Mock Provider",
    store,

    oauth: {
      getDefaultScopes: oauth.getDefaultScopes,
      start: oauth.start,
      callback: oauth.callback,
      refresh: oauth.refresh,
      disconnect: oauth.disconnect,
      validate: oauth.validate,
    },

    publish(
      account: ConnectedAccount,
      input: Omit<CreatePostInput, "platforms">,
    ): Promise<PublishResultItem> {
      return publishApi.publish(account, input);
    },

    delete(
      account: ConnectedAccount,
      input: DeletePostInput,
    ): Promise<DeletePostResult> {
      return publishApi.deletePost(account, input);
    },

    upload(account: ConnectedAccount, media: MediaItem): Promise<UploadResult> {
      return publishApi.upload(account, media);
    },

    async capabilities(_account?: ConnectedAccount): Promise<PlatformCapabilities> {
      return createMockCapabilities();
    },

    getPosts() {
      return store.getPosts();
    },

    getComments(postId?: string) {
      return store.getComments(postId);
    },

    getWebhooks() {
      return webhooks.getWebhooks();
    },

    getAnalytics(postId?: string) {
      return analytics.getAnalytics(postId);
    },

    getUsers() {
      return store.getUsers();
    },

    reset() {
      return store.reset();
    },

    async emitWebhook(event: string, payload?: unknown): Promise<MockWebhook> {
      const flags = await getScenarioFlags();
      await applyScenarios({
        flags,
        operation: "webhook",
        platform: MOCK_PLATFORM_ID,
      });
      return webhooks.emitWebhook({ event, payload });
    },

    async addComment(postId: string, text: string, authorId?: string): Promise<MockComment> {
      const post = await store.getPost(postId);
      if (!post) {
        throw new Error(`Post not found: ${postId}`);
      }

      const users = await store.getUsers();
      const author = authorId
        ? await store.getUser(authorId)
        : users[0];

      const comment: MockComment = {
        id: store.nextId("comment"),
        postId,
        text,
        authorId: author?.id ?? store.nextId("user"),
        createdAt: Date.now(),
      };

      await store.saveComment(comment);
      return comment;
    },
  };

  return provider;
}
