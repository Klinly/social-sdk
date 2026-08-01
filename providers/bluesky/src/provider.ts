import type { SocialProvider } from "@social-sdk/types";
import { getBlueskyCapabilities } from "./capabilities.js";
import { createBlueskyOAuth } from "./oauth.js";
import { createBlueskyPublish } from "./publish.js";
import type { BlueskyProviderConfig } from "./session.js";

export type { BlueskyProviderConfig } from "./session.js";
export {
  DEFAULT_BLUESKY_SERVICE,
  createSession,
  refreshSession,
  getSession,
  sessionToTokenSet,
  sessionResponseToAccount,
} from "./session.js";
export {
  encodeCredentialsCode,
  decodeCredentialsCode,
  buildLoginAuthorizationUrl,
  loginWithAppPassword,
  createBlueskyOAuth,
} from "./oauth.js";
export { getBlueskyCapabilities } from "./capabilities.js";

export function createBlueskyProvider(config: BlueskyProviderConfig = {}): SocialProvider {
  const oauth = createBlueskyOAuth(config);
  const publishApi = createBlueskyPublish(config);

  return {
    id: "bluesky",
    name: "Bluesky",

    oauth,

    async publish(account, input) {
      return publishApi.publish(account, input);
    },

    async delete(account, input) {
      return publishApi.delete(account, input);
    },

    async upload(account, media) {
      return publishApi.upload(account, media);
    },

    async capabilities() {
      return getBlueskyCapabilities();
    },
  };
}
