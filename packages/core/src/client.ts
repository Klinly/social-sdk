import type {
  ConnectedAccount,
  DevtoolsOptions,
  DevtoolsRecorder,
  Logger,
  PlatformCapabilities,
  PlatformId,
  SocialSDKConfig,
} from "@social-sdk/types";
import {
  composeLoggers,
  createDevtoolsLogger,
  createDevtoolsRecorder,
  createError,
  createLogger,
  log,
} from "@social-sdk/utils";
import { createAuthApi, type AuthApi } from "./auth.js";
import { createPostsApi, type PostsApi } from "./posts.js";
import { createProviderRegistry, type ProviderRegistry } from "./registry.js";

export interface SocialSDK {
  auth: AuthApi;
  posts: PostsApi;
  capabilities(
    accountOrPlatform: ConnectedAccount | PlatformId,
  ): Promise<PlatformCapabilities>;
  providers: ProviderRegistry;
  /** Access a registered provider for escape-hatch / advanced use. */
  provider(platform: PlatformId): ReturnType<ProviderRegistry["get"]>;
  /** Active environment label (sandbox | shadow | production). */
  environment: SocialSDKConfig["environment"];
  /** Devtools recorder when enabled. */
  recorder?: DevtoolsRecorder;
}

function resolveDevtools(
  config: SocialSDKConfig,
): { recorder?: DevtoolsRecorder; logger: Logger } {
  const environment = config.environment ?? "sandbox";
  let recorder = config.recorder;

  if (config.devtools && !recorder) {
    const options: DevtoolsOptions =
      typeof config.devtools === "boolean" ? {} : config.devtools;
    recorder = createDevtoolsRecorder({
      ...options,
      environment: options.environment ?? environment,
    });
  }

  const baseLogger =
    config.logger ??
    createLogger({
      level: config.logLevel,
      debug: config.debug,
      verbose: config.verbose,
    });

  if (!recorder) {
    return { logger: baseLogger };
  }

  const consoleEnabled =
    typeof config.devtools === "object" ? config.devtools.console !== false : true;

  const devtoolsLogger = createDevtoolsLogger({
    recorder,
    level: "debug",
    debug: true,
    verbose: config.verbose,
    console: config.logger ? false : consoleEnabled,
  });

  return {
    recorder,
    logger: config.logger ? composeLoggers(config.logger, devtoolsLogger) : devtoolsLogger,
  };
}

export function createSocialSDK(config: SocialSDKConfig): SocialSDK {
  if (!config.providers?.length) {
    throw createError({
      platform: "unknown",
      operation: "createSocialSDK",
      code: "configuration_error",
      message: "At least one provider is required.",
      retryable: false,
    });
  }

  const environment = config.environment ?? "sandbox";
  const { logger, recorder } = resolveDevtools(config);
  const registry = createProviderRegistry(config.providers);

  const auth = createAuthApi({
    registry,
    storage: config.storage,
    sessionStore: config.sessionStore,
    credentials: config.credentials,
    organizationId: config.organizationId,
    logger,
    recorder,
    environment,
  });

  const posts = createPostsApi({
    registry,
    storage: config.storage,
    auth,
    logger,
    defaultTimeoutMs: config.defaultTimeoutMs,
    recorder,
    environment,
  });

  log(logger, "info", `SocialSDK initialized with providers: ${registry.ids().join(", ")}`, {
    operation: "init",
    data: {
      environment,
      devtools: Boolean(recorder),
      devtoolsTimeline: {
        event: "sdk_init",
        severity: "info",
        message: `SDK ready · ${registry.ids().join(", ")}`,
        environment,
      },
    },
  });

  recorder?.recordTimeline({
    event: "sdk_init",
    severity: "success",
    message: `SDK initialized (${registry.ids().join(", ")})`,
    environment,
  });

  return {
    auth,
    posts,
    providers: registry,
    environment,
    recorder,
    provider(platform) {
      return registry.get(platform);
    },
    async capabilities(accountOrPlatform) {
      if (typeof accountOrPlatform === "string") {
        const provider = registry.get(accountOrPlatform);
        return provider.capabilities();
      }
      const provider = registry.get(accountOrPlatform.platform);
      return provider.capabilities(accountOrPlatform);
    },
  };
}

/** Alias matching the "new SocialSDK" mental model while staying functional. */
export function SocialSDK(config: SocialSDKConfig): SocialSDK {
  return createSocialSDK(config);
}
