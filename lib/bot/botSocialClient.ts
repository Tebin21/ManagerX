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
