import { Linking } from 'react-native';
import type { BotAccountConnection, BotPlatform } from './types';

export const BOT_API_BASE = 'https://www.froshiar.store';
export const BOT_OAUTH_REDIRECT = 'froshiar://bot/oauth-callback';

export interface OAuthCallbackResult {
  status: 'ok' | 'error';
  platform?: BotPlatform;
  accountName?: string;
  accountId?: string;
  accessToken?: string;
  userAccessToken?: string;
  refreshToken?: string;
  pageId?: string;
  igUserId?: string;
  reason?: string;
}

export async function startSocialOAuth(platform: BotPlatform, userEmail?: string | null): Promise<void> {
  const normalized = platform === 'facebook_instagram' ? 'instagram' : platform;
  const url = `${BOT_API_BASE}/api/bot/oauth/${normalized}/start?uid=${encodeURIComponent(
    userEmail || '',
  )}&redirect=${encodeURIComponent(BOT_OAUTH_REDIRECT)}`;
  await Linking.openURL(url);
}

export function parseOAuthCallbackUrl(url: string): OAuthCallbackResult | null {
  if (!url || !url.startsWith(BOT_OAUTH_REDIRECT)) return null;
  try {
    const queryIdx = url.indexOf('?');
    if (queryIdx === -1) return null;
    const params = new URLSearchParams(url.slice(queryIdx + 1));
    const status = params.get('status') === 'ok' ? 'ok' : 'error';
    const platform = (params.get('platform') || undefined) as BotPlatform | undefined;
    return {
      status,
      platform,
      accountName: params.get('accountName') || undefined,
      accountId: params.get('accountId') || undefined,
      accessToken: params.get('accessToken') || undefined,
      userAccessToken: params.get('userAccessToken') || undefined,
      refreshToken: params.get('refreshToken') || undefined,
      pageId: params.get('pageId') || undefined,
      igUserId: params.get('igUserId') || undefined,
      reason: params.get('reason') || undefined,
    };
  } catch {
    return null;
  }
}

export async function publishToSocialApi(input: {
  platform: BotPlatform;
  caption: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  scheduledAt?: string;
  connection: BotAccountConnection;
}): Promise<{ ok: boolean; externalPostId?: string; publishedUrl?: string; error?: string }> {
  const targetPlatform = input.platform === 'facebook_instagram' ? 'facebook' : input.platform;
  try {
    const res = await fetch(`${BOT_API_BASE}/api/bot/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: targetPlatform,
        caption: input.caption,
        mediaUrl: input.mediaUrl,
        mediaType: input.mediaType || 'text',
        scheduledAt: input.scheduledAt,
        connection: {
          accessToken: input.connection.accessToken,
          pageId: input.connection.pageId,
          igUserId: input.connection.igUserId,
          accountId: input.connection.accountId,
        },
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      externalPostId?: string;
      publishedUrl?: string;
      error?: string;
    };
    return {
      ok: Boolean(res.ok && data.ok),
      externalPostId: data.externalPostId,
      publishedUrl: data.publishedUrl,
      error: data.error,
    };
  } catch (e: unknown) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'Network error',
    };
  }
}

export interface MetaOverviewPost {
  id: string;
  pageId?: string;
  pageName?: string;
  pageAvatar?: string;
  caption: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  permalink?: string;
  likes: number;
  comments: number;
  views?: number;
  createdAt: string;
  platform: 'instagram' | 'facebook';
}

export async function fetchActivePagesPosts(input: {
  pages: Array<{
    id: string;
    name: string;
    pictureUrl?: string;
    accessToken?: string;
    igAccount?: {
      id: string;
      username?: string;
      name?: string;
      profilePictureUrl?: string;
    };
  }>;
  platform: 'instagram' | 'facebook';
}): Promise<{ ok: boolean; posts?: MetaOverviewPost[]; error?: string }> {
  try {
    const res = await fetch(`${BOT_API_BASE}/api/bot/meta/posts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return await res.json();
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function fetchMetaOverview(input: {
  userAccessToken?: string;
  accessToken?: string;
  activePageId?: string;
  platform: 'instagram' | 'facebook';
}): Promise<{
  ok: boolean;
  meName?: string;
  pages?: Array<{
    id: string;
    name: string;
    pictureUrl?: string;
    accessToken?: string;
    followersCount?: number;
    active: boolean;
    igAccount?: {
      id: string;
      username?: string;
      name?: string;
      profilePictureUrl?: string;
      followersCount?: number;
      mediaCount?: number;
    };
  }>;
  stats?: {
    postsCount: number;
    commentsCount: number;
    messagesCount: number;
    followersCount: number;
    syncedAt: string;
  };
  posts?: MetaOverviewPost[];
  notice?: string;
  error?: string;
}> {
  try {
    const res = await fetch(`${BOT_API_BASE}/api/bot/meta/overview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    return await res.json();
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}
