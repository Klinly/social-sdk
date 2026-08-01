import type { ConnectedAccount } from "@social-sdk/types";
import { createHttpClient } from "@social-sdk/utils";
import type { ResolvedXConfig } from "./config.js";

export interface XUser {
  id: string;
  name: string;
  username: string;
  profile_image_url?: string;
}

export interface XUsersMeResponse {
  data: XUser;
}

export function createXApiClient(accessToken: string, config: ResolvedXConfig) {
  return createHttpClient({
    platform: "x",
    baseUrl: config.apiBaseUrl,
    defaultHeaders: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function createXUploadClient(accessToken: string) {
  return createHttpClient({
    platform: "x",
    defaultHeaders: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export async function fetchCurrentUser(
  accessToken: string,
  config: ResolvedXConfig,
): Promise<XUser> {
  const http = createXApiClient(accessToken, config);
  const res = await http.request<XUsersMeResponse>("users/me", {
    query: {
      "user.fields": "profile_image_url,username",
    },
  });
  return res.data.data;
}

export function getTweetUrl(username: string | undefined, tweetId: string): string | undefined {
  if (!username) return undefined;
  return `https://x.com/${username}/status/${tweetId}`;
}

export function getAccessToken(account: ConnectedAccount): string {
  return account.tokens.accessToken;
}
