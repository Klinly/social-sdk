import type { SocialProvider } from "@social-sdk/types";
import { getInstagramCapabilities } from "./capabilities.js";
import {
  createInstagramOAuth,
  type InstagramProviderConfig,
} from "./oauth.js";
import {
  deleteInstagramPost,
  publishInstagramPost,
  uploadInstagramMedia,
} from "./publish.js";

export type { InstagramProviderConfig } from "./oauth.js";

export function createInstagramProvider(
  config?: InstagramProviderConfig,
): SocialProvider {
  const oauth = createInstagramOAuth(config);

  return {
    id: "instagram",
    name: "Instagram",

    oauth,

    publish(account, input) {
      return publishInstagramPost(account, input, config);
    },

    delete(account, input) {
      return deleteInstagramPost(account, input, config);
    },

    upload(account, media) {
      return uploadInstagramMedia(account, media, config);
    },

    async capabilities() {
      return getInstagramCapabilities();
    },
  };
}
