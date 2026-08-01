import type { SocialProvider } from "@social-sdk/types";
import { getXCapabilities } from "./capabilities.js";
import { resolveXConfig, type XProviderConfig } from "./config.js";
import { createXOAuth } from "./oauth.js";
import { deleteXTweet, publishXTweet, uploadXMedia } from "./publish.js";

export function createXProvider(config?: XProviderConfig): SocialProvider {
  const resolved = resolveXConfig(config);

  return {
    id: "x",
    name: "X",

    oauth: createXOAuth(resolved),

    publish(account, input) {
      return publishXTweet(account, input, resolved);
    },

    delete(account, input) {
      return deleteXTweet(account, input, resolved);
    },

    upload(account, media) {
      return uploadXMedia(account, media, resolved);
    },

    capabilities() {
      return Promise.resolve(getXCapabilities());
    },
  };
}
