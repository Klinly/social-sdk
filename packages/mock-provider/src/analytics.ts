import type { MockAnalytics, MockStore } from "./store.js";

export function createMockAnalytics(store: MockStore) {
  async function getAnalytics(postId?: string): Promise<MockAnalytics[]> {
    return store.getAnalytics(postId);
  }

  async function recordImpression(postId: string): Promise<MockAnalytics> {
    return store.bumpAnalytics(postId, "impressions");
  }

  async function recordLike(postId: string): Promise<MockAnalytics> {
    return store.bumpAnalytics(postId, "likes");
  }

  async function recordShare(postId: string): Promise<MockAnalytics> {
    return store.bumpAnalytics(postId, "shares");
  }

  async function recordClick(postId: string): Promise<MockAnalytics> {
    return store.bumpAnalytics(postId, "clicks");
  }

  return {
    getAnalytics,
    recordImpression,
    recordLike,
    recordShare,
    recordClick,
  };
}

export type MockAnalyticsApi = ReturnType<typeof createMockAnalytics>;
