/**
 * Platform identifiers supported by social-sdk.
 * Extensible for future providers without core changes.
 */
export type PlatformId =
  | "x"
  | "bluesky"
  | "instagram"
  | "facebook"
  | "threads"
  | "pinterest"
  | "linkedin"
  | "tiktok"
  | "youtube"
  | "discord"
  | "reddit"
  | "mastodon"
  | "mock"
  | (string & {});

export type AccountType = "personal" | "business" | "page" | "organization";

export type TokenType = "bearer" | "oauth1" | "app_password" | "session";
