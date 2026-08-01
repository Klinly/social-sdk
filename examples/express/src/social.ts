import {
  createSocialSDK,
  createMemoryTokenStorage,
  createMemorySessionStore,
} from "@social-sdk/core";
import { createMockProvider } from "@social-sdk/mock-provider";

export const social = createSocialSDK({
  providers: [createMockProvider({ seed: "express-example" })],
  storage: createMemoryTokenStorage(),
  sessionStore: createMemorySessionStore(),
  credentials: {
    mock: {
      clientId: process.env.MOCK_CLIENT_ID ?? "mock-client-id",
      clientSecret: process.env.MOCK_CLIENT_SECRET ?? "mock-client-secret",
      redirectUri:
        process.env.MOCK_REDIRECT_URI ??
        "http://localhost:3000/api/auth/callback/mock",
    },
  },
});
