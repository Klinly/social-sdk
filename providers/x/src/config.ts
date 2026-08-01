export const X_DEFAULT_SCOPES = [
  "tweet.read",
  "tweet.write",
  "users.read",
  "offline.access",
] as const;

export const X_DEFAULT_AUTHORIZE_URL = "https://twitter.com/i/oauth2/authorize";
export const X_DEFAULT_TOKEN_URL = "https://api.twitter.com/2/oauth2/token";
export const X_DEFAULT_API_BASE_URL = "https://api.twitter.com/2/";
export const X_DEFAULT_UPLOAD_BASE_URL = "https://upload.twitter.com/1.1";

/** Simple upload limit for images (5 MB). */
export const X_SIMPLE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

/** Chunk size for chunked media upload (4 MB). */
export const X_CHUNK_SIZE_BYTES = 4 * 1024 * 1024;

export interface XProviderConfig {
  apiBaseUrl?: string;
  uploadBaseUrl?: string;
  authorizeUrl?: string;
  tokenUrl?: string;
  defaultScopes?: string[];
}

export interface ResolvedXConfig {
  apiBaseUrl: string;
  uploadBaseUrl: string;
  authorizeUrl: string;
  tokenUrl: string;
  defaultScopes: string[];
}

export function resolveXConfig(config?: XProviderConfig): ResolvedXConfig {
  const apiBaseUrl = config?.apiBaseUrl ?? X_DEFAULT_API_BASE_URL;
  return {
    apiBaseUrl: apiBaseUrl.endsWith("/") ? apiBaseUrl : `${apiBaseUrl}/`,
    uploadBaseUrl: config?.uploadBaseUrl ?? X_DEFAULT_UPLOAD_BASE_URL,
    authorizeUrl: config?.authorizeUrl ?? X_DEFAULT_AUTHORIZE_URL,
    tokenUrl: config?.tokenUrl ?? X_DEFAULT_TOKEN_URL,
    defaultScopes: config?.defaultScopes ?? [...X_DEFAULT_SCOPES],
  };
}
