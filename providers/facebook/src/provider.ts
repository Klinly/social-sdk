import type { SocialProvider } from "@social-sdk/types";
import { getFacebookCapabilities } from "./capabilities.js";
import {
  createFacebookOAuth,
  type FacebookProviderConfig,
} from "./oauth.js";
import {
  deleteFacebookPost,
  publishFacebookPost,
  uploadFacebookMedia,
} from "./publish.js";

export type { FacebookProviderConfig } from "./oauth.js";

export function createFacebookProvider(
  config?: FacebookProviderConfig,
): SocialProvider {
  const oauth = createFacebookOAuth(config);

  return {
    id: "facebook",
    name: "Facebook",

    oauth,

    publish(account, input) {
      return publishFacebookPost(account, input, config);
    },

    delete(account, input) {
      return deleteFacebookPost(account, input, config);
    },

    upload(account, media) {
      return uploadFacebookMedia(account, media, config);
    },

    async capabilities() {
      return getFacebookCapabilities();
    },
  };
}
