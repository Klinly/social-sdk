import type { PlatformId, SocialProvider } from "@social-sdk/types";
import { createError } from "@social-sdk/utils";

export function createProviderRegistry(providers: SocialProvider[]) {
  const map = new Map<PlatformId, SocialProvider>();

  for (const provider of providers) {
    if (map.has(provider.id)) {
      throw createError({
        platform: provider.id,
        operation: "registry.register",
        code: "configuration_error",
        message: `Duplicate provider registered: ${provider.id}`,
        retryable: false,
      });
    }
    map.set(provider.id, provider);
  }

  return {
    get(platform: PlatformId): SocialProvider {
      const provider = map.get(platform);
      if (!provider) {
        throw createError({
          platform,
          operation: "registry.get",
          code: "configuration_error",
          message: `Provider not registered: ${platform}. Pass it in SocialSDK({ providers: [...] }).`,
          retryable: false,
        });
      }
      return provider;
    },
    has(platform: PlatformId): boolean {
      return map.has(platform);
    },
    list(): SocialProvider[] {
      return [...map.values()];
    },
    ids(): PlatformId[] {
      return [...map.keys()];
    },
  };
}

export type ProviderRegistry = ReturnType<typeof createProviderRegistry>;
