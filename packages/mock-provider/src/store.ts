import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import type {
  ConnectedAccount,
  CreatePostInput,
  LinkMetadata,
  MediaItem,
} from "@social-sdk/types";
import { createId } from "@social-sdk/utils";
import { createSeededId, createSeededRandom } from "./prng.js";

export type AccountPersona =
  | "small_creator"
  | "large_creator"
  | "startup"
  | "brand"
  | "news"
  | "influencer"
  | "enterprise";

export type EngagementLevel = "low" | "medium" | "high" | "viral";

export type CommentStyle =
  | "positive"
  | "negative"
  | "spam"
  | "questions"
  | "mixed"
  | "custom";

export interface MockPost {
  id: string;
  accountId: string;
  externalAccountId: string;
  text?: string;
  media?: MediaItem[];
  link?: LinkMetadata;
  idempotencyKey?: string;
  correlationId?: string;
  createdAt: number;
  url: string;
}

export interface MockComment {
  id: string;
  postId: string;
  text: string;
  authorId: string;
  createdAt: number;
}

export interface MockWebhook {
  id: string;
  event: string;
  payload: unknown;
  receivedAt: number;
}

export interface MockAnalytics {
  postId: string;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  recordedAt: number;
}

export interface MockAnalyticsPoint {
  date: string;
  impressions: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  followers?: number;
  engagement?: number;
}

export interface MockUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  persona?: AccountPersona;
  followerCount: number;
  followingCount: number;
  createdAt: number;
}

export interface MockNotification {
  id: string;
  userId: string;
  type: "like" | "comment" | "mention" | "follow" | "share" | "message" | "system";
  message: string;
  relatedPostId?: string;
  relatedUserId?: string;
  read: boolean;
  createdAt: number;
}

export interface MockMention {
  id: string;
  postId: string;
  mentionedUserId: string;
  authorId: string;
  text: string;
  createdAt: number;
}

export interface MockMessage {
  id: string;
  conversationId: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  read: boolean;
  createdAt: number;
}

export interface MockLike {
  id: string;
  postId: string;
  userId: string;
  createdAt: number;
}

export interface MockShare {
  id: string;
  postId: string;
  userId: string;
  createdAt: number;
}

export interface MockBookmark {
  id: string;
  postId: string;
  userId: string;
  createdAt: number;
}

export interface ScenarioProfile {
  persona?: AccountPersona;
  engagement?: EngagementLevel;
  commentStyle?: CommentStyle;
  seed?: number | string;
  generatedAt?: number;
  postCount?: number;
  analyticsDays?: number;
  metadata?: Record<string, unknown>;
}

export interface MockMediaRecord {
  id: string;
  accountId: string;
  mimeType: string;
  filename?: string;
  altText?: string;
  url: string;
  createdAt: number;
}

export interface PendingOAuthRecord {
  state: string;
  codeVerifier?: string;
  clientId: string;
  redirectUri: string;
  scopes: string[];
  organizationId?: string;
  accountType?: ConnectedAccount["accountType"];
  opaqueState?: string;
  createdAt: number;
  expiresAt: number;
}

export interface MockStoreSnapshot {
  posts: MockPost[];
  comments: MockComment[];
  webhooks: MockWebhook[];
  analytics: MockAnalytics[];
  analyticsSeries: MockAnalyticsPoint[];
  users: MockUser[];
  accounts: ConnectedAccount[];
  media: MockMediaRecord[];
  oauthSessions: PendingOAuthRecord[];
  notifications: MockNotification[];
  mentions: MockMention[];
  messages: MockMessage[];
  likes: MockLike[];
  shares: MockShare[];
  bookmarks: MockBookmark[];
  scenarioProfile?: ScenarioProfile | null;
}

export interface MockStoreOptions {
  directory?: string;
  seed?: number | string;
}

export interface MockStore {
  nextId(prefix?: string): string;
  random(): number;
  isDeterministic(): boolean;

  savePost(post: MockPost): Promise<void>;
  getPosts(): Promise<MockPost[]>;
  getPost(id: string): Promise<MockPost | null>;
  deletePost(id: string): Promise<boolean>;

  saveComment(comment: MockComment): Promise<void>;
  getComments(postId?: string): Promise<MockComment[]>;

  saveWebhook(webhook: MockWebhook): Promise<void>;
  getWebhooks(): Promise<MockWebhook[]>;

  getAnalytics(postId?: string): Promise<MockAnalytics[]>;
  setAnalytics(analytics: MockAnalytics): Promise<void>;
  bumpAnalytics(postId: string, field: keyof Omit<MockAnalytics, "postId" | "recordedAt">): Promise<MockAnalytics>;

  getAnalyticsSeries(): Promise<MockAnalyticsPoint[]>;
  setAnalyticsSeries(points: MockAnalyticsPoint[]): Promise<void>;
  addAnalyticsPoint(point: MockAnalyticsPoint): Promise<void>;

  saveUser(user: MockUser): Promise<void>;
  getUsers(): Promise<MockUser[]>;
  getUser(id: string): Promise<MockUser | null>;

  saveAccount(account: ConnectedAccount): Promise<void>;
  getAccount(id: string): Promise<ConnectedAccount | null>;
  deleteAccount(id: string): Promise<boolean>;

  saveMedia(record: MockMediaRecord): Promise<void>;
  getMedia(id: string): Promise<MockMediaRecord | null>;

  saveOAuthSession(session: PendingOAuthRecord): Promise<void>;
  getOAuthSession(state: string): Promise<PendingOAuthRecord | null>;
  deleteOAuthSession(state: string): Promise<void>;

  saveNotification(notification: MockNotification): Promise<void>;
  getNotifications(userId?: string): Promise<MockNotification[]>;
  deleteNotification(id: string): Promise<boolean>;

  saveMention(mention: MockMention): Promise<void>;
  getMentions(userId?: string): Promise<MockMention[]>;

  saveMessage(message: MockMessage): Promise<void>;
  getMessages(conversationId?: string): Promise<MockMessage[]>;

  saveLike(like: MockLike): Promise<void>;
  getLikes(postId?: string): Promise<MockLike[]>;
  deleteLike(id: string): Promise<boolean>;

  saveShare(share: MockShare): Promise<void>;
  getShares(postId?: string): Promise<MockShare[]>;

  saveBookmark(bookmark: MockBookmark): Promise<void>;
  getBookmarks(userId?: string): Promise<MockBookmark[]>;
  deleteBookmark(id: string): Promise<boolean>;

  getScenarioProfile(): Promise<ScenarioProfile | null>;
  setScenarioProfile(profile: ScenarioProfile | null): Promise<void>;

  replaceSnapshot(snapshot: MockStoreSnapshot): Promise<void>;
  reset(): Promise<void>;
  snapshot(): Promise<MockStoreSnapshot>;
}

interface MemoryState {
  posts: Map<string, MockPost>;
  comments: Map<string, MockComment>;
  webhooks: MockWebhook[];
  analytics: Map<string, MockAnalytics>;
  analyticsSeries: MockAnalyticsPoint[];
  users: Map<string, MockUser>;
  accounts: Map<string, ConnectedAccount>;
  media: Map<string, MockMediaRecord>;
  oauthSessions: Map<string, PendingOAuthRecord>;
  notifications: Map<string, MockNotification>;
  mentions: Map<string, MockMention>;
  messages: Map<string, MockMessage>;
  likes: Map<string, MockLike>;
  shares: Map<string, MockShare>;
  bookmarks: Map<string, MockBookmark>;
  scenarioProfile: ScenarioProfile | null;
}

function createIdGenerator(seed?: number | string): {
  nextId: (prefix?: string) => string;
  random: () => number;
  isDeterministic: boolean;
} {
  if (seed !== undefined) {
    const random = createSeededRandom(seed);
    return {
      nextId: (prefix = "") => createSeededId(random, prefix),
      random,
      isDeterministic: true,
    };
  }
  return {
    nextId: (prefix = "") => createId(prefix),
    random: Math.random,
    isDeterministic: false,
  };
}

function normalizeUser(user: MockUser): MockUser {
  return {
    ...user,
    followerCount: user.followerCount ?? 0,
    followingCount: user.followingCount ?? 0,
  };
}

function emptySnapshot(): MockStoreSnapshot {
  return {
    posts: [],
    comments: [],
    webhooks: [],
    analytics: [],
    analyticsSeries: [],
    users: [],
    accounts: [],
    media: [],
    oauthSessions: [],
    notifications: [],
    mentions: [],
    messages: [],
    likes: [],
    shares: [],
    bookmarks: [],
    scenarioProfile: null,
  };
}

function cloneSnapshot(state: MemoryState): MockStoreSnapshot {
  return {
    posts: [...state.posts.values()],
    comments: [...state.comments.values()],
    webhooks: [...state.webhooks],
    analytics: [...state.analytics.values()],
    analyticsSeries: [...state.analyticsSeries],
    users: [...state.users.values()],
    accounts: [...state.accounts.values()],
    media: [...state.media.values()],
    oauthSessions: [...state.oauthSessions.values()],
    notifications: [...state.notifications.values()],
    mentions: [...state.mentions.values()],
    messages: [...state.messages.values()],
    likes: [...state.likes.values()],
    shares: [...state.shares.values()],
    bookmarks: [...state.bookmarks.values()],
    scenarioProfile: state.scenarioProfile
      ? structuredClone(state.scenarioProfile)
      : null,
  };
}

function applySnapshot(state: MemoryState, snapshot: Partial<MockStoreSnapshot>): void {
  const full = { ...emptySnapshot(), ...snapshot };
  state.posts = new Map(full.posts.map((p) => [p.id, p]));
  state.comments = new Map(full.comments.map((c) => [c.id, c]));
  state.webhooks = [...full.webhooks];
  state.analytics = new Map(full.analytics.map((a) => [a.postId, a]));
  state.analyticsSeries = [...(full.analyticsSeries ?? [])];
  state.users = new Map((full.users ?? []).map((u) => [u.id, normalizeUser(u)]));
  state.accounts = new Map(full.accounts.map((a) => [a.id, a]));
  state.media = new Map(full.media.map((m) => [m.id, m]));
  state.oauthSessions = new Map(full.oauthSessions.map((s) => [s.state, s]));
  state.notifications = new Map((full.notifications ?? []).map((n) => [n.id, n]));
  state.mentions = new Map((full.mentions ?? []).map((m) => [m.id, m]));
  state.messages = new Map((full.messages ?? []).map((m) => [m.id, m]));
  state.likes = new Map((full.likes ?? []).map((l) => [l.id, l]));
  state.shares = new Map((full.shares ?? []).map((s) => [s.id, s]));
  state.bookmarks = new Map((full.bookmarks ?? []).map((b) => [b.id, b]));
  state.scenarioProfile = full.scenarioProfile ?? null;
}

function defaultAnalytics(postId: string, random: () => number): MockAnalytics {
  return {
    postId,
    impressions: Math.floor(random() * 900) + 100,
    likes: Math.floor(random() * 50),
    comments: Math.floor(random() * 20),
    shares: Math.floor(random() * 10),
    clicks: Math.floor(random() * 30),
    recordedAt: Date.now(),
  };
}

function createEmptyState(): MemoryState {
  return {
    posts: new Map(),
    comments: new Map(),
    webhooks: [],
    analytics: new Map(),
    analyticsSeries: [],
    users: new Map(),
    accounts: new Map(),
    media: new Map(),
    oauthSessions: new Map(),
    notifications: new Map(),
    mentions: new Map(),
    messages: new Map(),
    likes: new Map(),
    shares: new Map(),
    bookmarks: new Map(),
    scenarioProfile: null,
  };
}

function createMemoryStore(options: MockStoreOptions = {}): MockStore {
  const ids = createIdGenerator(options.seed);
  const state = createEmptyState();
  return buildStore(state, ids, options.directory);
}

function buildStore(
  state: MemoryState,
  ids: ReturnType<typeof createIdGenerator>,
  directory?: string,
): MockStore {
  async function persist(): Promise<void> {
    if (!directory) return;
    await mkdir(directory, { recursive: true });
    const snapshot = cloneSnapshot(state);
    await writeFile(
      join(directory, "store.json"),
      JSON.stringify(snapshot, null, 2),
      "utf8",
    );
  }

  async function loadFromDisk(): Promise<void> {
    if (!directory) return;
    try {
      const raw = await readFile(join(directory, "store.json"), "utf8");
      applySnapshot(state, JSON.parse(raw) as Partial<MockStoreSnapshot>);
    } catch {
      // fresh store
    }
  }

  const loaded = loadFromDisk();

  const store: MockStore = {
    nextId: ids.nextId,
    random: ids.random,
    isDeterministic: () => ids.isDeterministic,

    async savePost(post) {
      await loaded;
      state.posts.set(post.id, structuredClone(post));
      await persist();
    },

    async getPosts() {
      await loaded;
      return [...state.posts.values()].map((p) => structuredClone(p));
    },

    async getPost(id) {
      await loaded;
      const post = state.posts.get(id);
      return post ? structuredClone(post) : null;
    },

    async deletePost(id) {
      await loaded;
      const deleted = state.posts.delete(id);
      state.analytics.delete(id);
      if (deleted) await persist();
      return deleted;
    },

    async saveComment(comment) {
      await loaded;
      state.comments.set(comment.id, structuredClone(comment));
      await store.bumpAnalytics(comment.postId, "comments");
      await persist();
    },

    async getComments(postId) {
      await loaded;
      const all = [...state.comments.values()];
      return postId ? all.filter((c) => c.postId === postId) : all;
    },

    async saveWebhook(webhook) {
      await loaded;
      state.webhooks.push(structuredClone(webhook));
      await persist();
    },

    async getWebhooks() {
      await loaded;
      return state.webhooks.map((w) => structuredClone(w));
    },

    async getAnalytics(postId) {
      await loaded;
      const all = [...state.analytics.values()];
      return postId ? all.filter((a) => a.postId === postId) : all;
    },

    async setAnalytics(analytics) {
      await loaded;
      state.analytics.set(analytics.postId, structuredClone(analytics));
      await persist();
    },

    async bumpAnalytics(postId, field) {
      await loaded;
      let record = state.analytics.get(postId);
      if (!record) {
        record = defaultAnalytics(postId, ids.random);
        state.analytics.set(postId, record);
      }
      record[field] = (record[field] as number) + 1;
      record.recordedAt = Date.now();
      await persist();
      return structuredClone(record);
    },

    async getAnalyticsSeries() {
      await loaded;
      return state.analyticsSeries.map((p) => structuredClone(p));
    },

    async setAnalyticsSeries(points) {
      await loaded;
      state.analyticsSeries = points.map((p) => structuredClone(p));
      await persist();
    },

    async addAnalyticsPoint(point) {
      await loaded;
      const idx = state.analyticsSeries.findIndex((p) => p.date === point.date);
      if (idx >= 0) {
        state.analyticsSeries[idx] = structuredClone(point);
      } else {
        state.analyticsSeries.push(structuredClone(point));
        state.analyticsSeries.sort((a, b) => a.date.localeCompare(b.date));
      }
      await persist();
    },

    async saveUser(user) {
      await loaded;
      state.users.set(user.id, structuredClone(normalizeUser(user)));
      await persist();
    },

    async getUsers() {
      await loaded;
      return [...state.users.values()].map((u) => structuredClone(u));
    },

    async getUser(id) {
      await loaded;
      const user = state.users.get(id);
      return user ? structuredClone(user) : null;
    },

    async saveAccount(account) {
      await loaded;
      state.accounts.set(account.id, structuredClone(account));
      await persist();
    },

    async getAccount(id) {
      await loaded;
      const account = state.accounts.get(id);
      return account ? structuredClone(account) : null;
    },

    async deleteAccount(id) {
      await loaded;
      const deleted = state.accounts.delete(id);
      if (deleted) await persist();
      return deleted;
    },

    async saveMedia(record) {
      await loaded;
      state.media.set(record.id, structuredClone(record));
      await persist();
    },

    async getMedia(id) {
      await loaded;
      const media = state.media.get(id);
      return media ? structuredClone(media) : null;
    },

    async saveOAuthSession(session) {
      await loaded;
      state.oauthSessions.set(session.state, structuredClone(session));
      await persist();
    },

    async getOAuthSession(stateKey) {
      await loaded;
      const session = state.oauthSessions.get(stateKey);
      if (!session) return null;
      if (session.expiresAt < Date.now()) {
        state.oauthSessions.delete(stateKey);
        await persist();
        return null;
      }
      return structuredClone(session);
    },

    async deleteOAuthSession(stateKey) {
      await loaded;
      state.oauthSessions.delete(stateKey);
      await persist();
    },

    async saveNotification(notification) {
      await loaded;
      state.notifications.set(notification.id, structuredClone(notification));
      await persist();
    },

    async getNotifications(userId) {
      await loaded;
      const all = [...state.notifications.values()].map((n) => structuredClone(n));
      return userId ? all.filter((n) => n.userId === userId) : all;
    },

    async deleteNotification(id) {
      await loaded;
      const deleted = state.notifications.delete(id);
      if (deleted) await persist();
      return deleted;
    },

    async saveMention(mention) {
      await loaded;
      state.mentions.set(mention.id, structuredClone(mention));
      await persist();
    },

    async getMentions(userId) {
      await loaded;
      const all = [...state.mentions.values()];
      return userId
        ? all.filter((m) => m.mentionedUserId === userId)
        : all.map((m) => structuredClone(m));
    },

    async saveMessage(message) {
      await loaded;
      state.messages.set(message.id, structuredClone(message));
      await persist();
    },

    async getMessages(conversationId) {
      await loaded;
      const all = [...state.messages.values()];
      return conversationId
        ? all.filter((m) => m.conversationId === conversationId)
        : all.map((m) => structuredClone(m));
    },

    async saveLike(like) {
      await loaded;
      state.likes.set(like.id, structuredClone(like));
      await persist();
    },

    async getLikes(postId) {
      await loaded;
      const all = [...state.likes.values()];
      return postId ? all.filter((l) => l.postId === postId) : all.map((l) => structuredClone(l));
    },

    async deleteLike(id) {
      await loaded;
      const deleted = state.likes.delete(id);
      if (deleted) await persist();
      return deleted;
    },

    async saveShare(share) {
      await loaded;
      state.shares.set(share.id, structuredClone(share));
      await persist();
    },

    async getShares(postId) {
      await loaded;
      const all = [...state.shares.values()];
      return postId ? all.filter((s) => s.postId === postId) : all.map((s) => structuredClone(s));
    },

    async saveBookmark(bookmark) {
      await loaded;
      state.bookmarks.set(bookmark.id, structuredClone(bookmark));
      await persist();
    },

    async getBookmarks(userId) {
      await loaded;
      const all = [...state.bookmarks.values()];
      return userId
        ? all.filter((b) => b.userId === userId)
        : all.map((b) => structuredClone(b));
    },

    async deleteBookmark(id) {
      await loaded;
      const deleted = state.bookmarks.delete(id);
      if (deleted) await persist();
      return deleted;
    },

    async getScenarioProfile() {
      await loaded;
      return state.scenarioProfile ? structuredClone(state.scenarioProfile) : null;
    },

    async setScenarioProfile(profile) {
      await loaded;
      state.scenarioProfile = profile ? structuredClone(profile) : null;
      await persist();
    },

    async replaceSnapshot(snapshot) {
      await loaded;
      applySnapshot(state, snapshot);
      await persist();
    },

    async reset() {
      await loaded;
      applySnapshot(state, emptySnapshot());
      if (directory) {
        await rm(directory, { recursive: true, force: true });
      }
    },

    async snapshot() {
      await loaded;
      return cloneSnapshot(state);
    },
  };

  return store;
}

export function createMockStore(options: MockStoreOptions = {}): MockStore {
  return createMemoryStore(options);
}

export type PublishInput = Omit<CreatePostInput, "platforms">;

export async function findPostByIdempotencyKey(
  store: MockStore,
  key: string,
): Promise<MockPost | null> {
  const posts = await store.getPosts();
  return posts.find((p) => p.idempotencyKey === key) ?? null;
}

export async function wipeStoreDirectory(directory: string): Promise<void> {
  await rm(directory, { recursive: true, force: true });
}
