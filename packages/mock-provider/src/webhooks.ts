import type { MockStore, MockWebhook } from "./store.js";

export interface EmitWebhookInput {
  event: string;
  payload?: unknown;
}

export function createMockWebhooks(store: MockStore) {
  async function emitWebhook(input: EmitWebhookInput): Promise<MockWebhook> {
    const webhook: MockWebhook = {
      id: store.nextId("wh"),
      event: input.event,
      payload: input.payload ?? {},
      receivedAt: Date.now(),
    };
    await store.saveWebhook(webhook);
    return webhook;
  }

  async function getWebhooks(): Promise<MockWebhook[]> {
    return store.getWebhooks();
  }

  return { emitWebhook, getWebhooks };
}

export type MockWebhooks = ReturnType<typeof createMockWebhooks>;
