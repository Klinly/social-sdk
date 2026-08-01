import type {
  ConnectedAccount,
  CreatePostInput,
  CreatePostResult,
  DeletePostInput,
  DeletePostResult,
  DevtoolsRecorder,
  Logger,
  PlatformId,
  PublishResultItem,
  SdkEnvironment,
  SocialError,
  TokenStorage,
} from "@social-sdk/types";
import { isSocialError } from "@social-sdk/types";
import {
  assertValid,
  createError,
  createId,
  createMemoryIdempotencyStore,
  createPostInputSchema,
  log,
  type IdempotencyStore,
} from "@social-sdk/utils";
import type { ProviderRegistry } from "./registry.js";
import type { AuthApi } from "./auth.js";

export interface PostsApi {
  create(input: CreatePostInput): Promise<CreatePostResult>;
  delete(input: DeletePostInput): Promise<DeletePostResult>;
}

export function createPostsApi(deps: {
  registry: ProviderRegistry;
  storage?: TokenStorage;
  auth: AuthApi;
  logger?: Logger;
  defaultTimeoutMs?: number;
  idempotencyStore?: IdempotencyStore<CreatePostResult>;
  recorder?: DevtoolsRecorder;
  environment?: SdkEnvironment;
}): PostsApi {
  const idempotency =
    deps.idempotencyStore ?? createMemoryIdempotencyStore<CreatePostResult>();

  async function resolveAccount(
    platform: PlatformId,
    accountId?: string,
  ): Promise<ConnectedAccount> {
    if (!deps.storage) {
      throw createError({
        platform,
        operation: "posts",
        code: "configuration_error",
        message: "TokenStorage is required to publish. Pass storage when creating SocialSDK.",
        retryable: false,
      });
    }

    if (accountId) {
      const account = await deps.storage.get(accountId);
      if (!account) {
        throw createError({
          platform,
          operation: "posts",
          code: "not_found",
          message: `Account not found: ${accountId}`,
          retryable: false,
        });
      }
      return account;
    }

    const accounts = await deps.storage.getByPlatform(platform);
    if (accounts.length === 0) {
      throw createError({
        platform,
        operation: "posts",
        code: "not_found",
        message: `No connected account for platform "${platform}". Call social.auth.connect("${platform}") first.`,
        retryable: false,
      });
    }
    const first = accounts[0];
    if (!first) {
      throw createError({
        platform,
        operation: "posts",
        code: "not_found",
        message: `No connected account for platform "${platform}".`,
        retryable: false,
      });
    }
    return first;
  }

  return {
    async create(input) {
      const validated = assertValid(createPostInputSchema, input, "CreatePostInput");
      const correlationId = validated.correlationId ?? createId("corr");

      if (validated.idempotencyKey) {
        const existing = await idempotency.get(validated.idempotencyKey);
        if (existing) {
          log(deps.logger, "info", "Returning cached idempotent publish result", {
            correlationId,
            operation: "posts.create",
            data: { idempotencyKey: validated.idempotencyKey },
          });
          return existing.result;
        }
      }

      const results: PublishResultItem[] = await Promise.all(
        validated.platforms.map(async (platform) => {
          const started = Date.now();
          try {
            const provider = deps.registry.get(platform);
            let account = await resolveAccount(platform);

            // Soft-refresh expired tokens before publish
            const validation = await deps.auth.validate(account.id).catch(() => null);
            if (validation?.account) {
              account = validation.account;
            }

            const override = input.overrides?.[platform];
            const platformInput = {
              text: override?.text ?? input.text,
              media: override?.media ?? input.media,
              link: override?.link ?? input.link,
              overrides: input.overrides,
              idempotencyKey: validated.idempotencyKey
                ? `${validated.idempotencyKey}:${platform}`
                : undefined,
              correlationId,
              timeoutMs: validated.timeoutMs ?? deps.defaultTimeoutMs,
            };

            const result = await provider.publish(account, platformInput);
            const durationMs = result.durationMs || Date.now() - started;

            void deps.recorder?.recordRequest({
              sdkFunction: "social.posts.create",
              platform,
              environment: deps.environment,
              correlationId,
              durationMs,
              status: result.success ? "ok" : "error",
              severity: result.success ? "success" : "error",
              sdkPayload: platformInput,
              normalizedResponse: result,
              message: `social.posts.create(${platform})`,
            });

            if (result.success) {
              void deps.recorder?.recordTimeline({
                event: "post_created",
                severity: "success",
                message: `Post created · ${platform}`,
                platform,
                environment: deps.environment,
                correlationId,
                latencyMs: durationMs,
                status: "ok",
                data: { postId: result.postId, url: result.url },
              });
            }

            return {
              ...result,
              durationMs,
            };
          } catch (error) {
            const socialError: SocialError = isSocialError(error)
              ? { ...error, correlationId: error.correlationId ?? correlationId }
              : createError({
                  platform,
                  operation: "publish",
                  code: "publish_failed",
                  message:
                    error instanceof Error ? error.message : "Publish failed",
                  correlationId,
                  raw: error,
                });

            log(deps.logger, "error", socialError.message, {
              correlationId,
              platform,
              operation: "posts.create",
            });

            const durationMs = Date.now() - started;
            void deps.recorder?.recordRequest({
              sdkFunction: "social.posts.create",
              platform,
              environment: deps.environment,
              correlationId,
              durationMs,
              status: "error",
              severity: "error",
              sdkPayload: { text: input.text, platforms: [platform] },
              error: {
                code: socialError.code,
                message: socialError.message,
                retryable: socialError.retryable,
                raw: socialError.raw,
              },
              message: `social.posts.create(${platform}) failed`,
            });
            void deps.recorder?.recordTimeline({
              event: socialError.code === "rate_limited" ? "rate_limited" : "error",
              severity: "error",
              message: socialError.message,
              platform,
              environment: deps.environment,
              correlationId,
              latencyMs: durationMs,
              status: socialError.code,
            });

            return {
              platform,
              success: false,
              error: socialError,
              durationMs,
            };
          }
        }),
      );

      const result: CreatePostResult = {
        success: results.every((r) => r.success),
        results,
        correlationId,
        idempotencyKey: validated.idempotencyKey,
      };

      if (validated.idempotencyKey) {
        await idempotency.set(validated.idempotencyKey, result);
      }

      return result;
    },

    async delete(input) {
      const provider = deps.registry.get(input.platform);
      const account = await resolveAccount(input.platform, input.accountId);
      const started = Date.now();
      try {
        const result = await provider.delete(account, input);
        void deps.recorder?.recordTimeline({
          event: "post_deleted",
          severity: "info",
          message: `Post deleted · ${input.platform}`,
          platform: input.platform,
          environment: deps.environment,
          latencyMs: Date.now() - started,
          data: { postId: input.postId },
        });
        return result;
      } catch (error) {
        void deps.recorder?.recordTimeline({
          event: "error",
          severity: "error",
          message: error instanceof Error ? error.message : "Delete failed",
          platform: input.platform,
          environment: deps.environment,
          latencyMs: Date.now() - started,
        });
        throw error;
      }
    },
  };
}
