import { Linking } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import type { BotAccountConnection, BotMetaPage, BotPlatform } from './types';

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

async function uploadLocalImageToFbTemp(
  pageId: string,
  accessToken: string,
  localUri: string,
): Promise<{ publicUrl?: string; error?: string }> {
  try {
    const upRes = await FileSystem.uploadAsync(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(pageId)}/photos`,
      localUri,
      {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: 'source',
        parameters: {
          published: 'false',
          access_token: accessToken,
        },
      },
    );
    const upData = JSON.parse(upRes.body || '{}') as { id?: string; error?: { message?: string } };
    if (upRes.status < 200 || upRes.status >= 300 || !upData.id) {
      return { error: upData.error?.message || `FB photo upload HTTP ${upRes.status}` };
    }

    const infoRes = await fetch(
      `https://graph.facebook.com/v20.0/${encodeURIComponent(upData.id)}?fields=images&access_token=${encodeURIComponent(accessToken)}`,
    );
    const infoData = (await infoRes.json()) as {
      images?: Array<{ source?: string }>;
      error?: { message?: string };
    };
    const src = infoData.images?.[0]?.source;
    if (!src) {
      return { error: infoData.error?.message || 'Could not resolve public image URL from Facebook' };
    }
    return { publicUrl: src };
  } catch (e: unknown) {
    return { error: e instanceof Error ? e.message : 'Photo upload failed' };
  }
}

export async function publishDirectToMetaPages(input: {
  platform: BotPlatform;
  caption: string;
  localMediaUri?: string;
  mediaType?: 'image' | 'video' | 'text';
  igPages: BotMetaPage[];
  fbPages: BotMetaPage[];
  fallbackConn?: BotAccountConnection;
}): Promise<{
  ok: boolean;
  externalPostId?: string;
  publishedUrl?: string;
  publishedCount?: number;
  skippedIgNoImage?: boolean;
  needsImage?: boolean;
  error?: string;
}> {
  const wantIg = input.platform === 'instagram' || input.platform === 'facebook_instagram';
  const wantFb = input.platform === 'facebook' || input.platform === 'facebook_instagram';

  const targetIg = wantIg ? input.igPages.filter((p) => p.igAccount?.id && (p.accessToken || input.fallbackConn?.accessToken)) : [];
  const targetFb = wantFb ? input.fbPages.filter((p) => p.id && (p.accessToken || input.fallbackConn?.accessToken)) : [];

  if (targetIg.length === 0 && targetFb.length === 0) {
    if (!input.fallbackConn?.connected || !input.fallbackConn?.accessToken) {
      return { ok: false, error: 'هیچ پەیجێکی چالاک نەبەستراوەتەوە.' };
    }
  }

  let publicImageUrl = input.localMediaUri?.startsWith('http') ? input.localMediaUri : undefined;
  const isLocalFile = Boolean(input.localMediaUri && !input.localMediaUri.startsWith('http'));
  let skippedIgNoImage = false;

  if (wantIg && targetIg.length > 0 && !publicImageUrl) {
    if (!isLocalFile || !input.localMediaUri) {
      if (wantFb && targetFb.length > 0) {
        skippedIgNoImage = true;
      } else {
        return {
          ok: false,
          needsImage: true,
          error: 'بۆ پۆستکردن لە ئینستاگرام پێویستە وێنەیەک هەڵبژێریت.',
        };
      }
    } else {
      const helperPage = targetIg[0] || targetFb[0];
      const helperToken = helperPage?.accessToken || input.fallbackConn?.accessToken || '';
      if (!helperPage?.id || !helperToken) {
        return { ok: false, error: 'تۆکنی پەیجی فەیسبووک بۆ ناردنی وێنە بەردەست نییە.' };
      }
      const uploaded = await uploadLocalImageToFbTemp(helperPage.id, helperToken, input.localMediaUri);
      if (!uploaded.publicUrl) {
        return { ok: false, error: uploaded.error || 'نەتوانرا وێنەکە باربکرێت.' };
      }
      publicImageUrl = uploaded.publicUrl;
    }
  }

  let successCount = 0;
  let lastId: string | undefined;
  let lastUrl: string | undefined;
  let lastErr: string | undefined;

  // Publish to Instagram Business accounts
  for (const pg of targetIg) {
    const tok = pg.accessToken || input.fallbackConn?.accessToken || '';
    const igId = pg.igAccount?.id;
    if (!tok || !igId || !publicImageUrl) continue;
    try {
      const containerRes = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(igId)}/media?access_token=${encodeURIComponent(tok)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_url: publicImageUrl,
            caption: input.caption,
          }),
        },
      );
      const containerData = (await containerRes.json()) as { id?: string; error?: { message?: string } };
      if (!containerRes.ok || !containerData.id) {
        lastErr = containerData.error?.message || `IG media HTTP ${containerRes.status}`;
        continue;
      }

      const pubRes = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(igId)}/media_publish?access_token=${encodeURIComponent(tok)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ creation_id: containerData.id }),
        },
      );
      const pubData = (await pubRes.json()) as { id?: string; error?: { message?: string } };
      if (!pubRes.ok || !pubData.id) {
        lastErr = pubData.error?.message || `IG publish HTTP ${pubRes.status}`;
        continue;
      }
      successCount += 1;
      lastId = pubData.id;
      lastUrl = pg.igAccount?.username ? `https://www.instagram.com/${pg.igAccount.username}` : undefined;
    } catch (e: unknown) {
      lastErr = e instanceof Error ? e.message : 'Instagram publish failed';
    }
  }

  // Publish to Facebook Pages
  for (const pg of targetFb) {
    const tok = pg.accessToken || input.fallbackConn?.accessToken || '';
    if (!tok) continue;
    try {
      if (isLocalFile && input.localMediaUri) {
        const fbRes = await FileSystem.uploadAsync(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(pg.id)}/photos`,
          input.localMediaUri,
          {
            httpMethod: 'POST',
            uploadType: FileSystem.FileSystemUploadType.MULTIPART,
            fieldName: 'source',
            parameters: {
              caption: input.caption,
              published: 'true',
              access_token: tok,
            },
          },
        );
        const fbData = JSON.parse(fbRes.body || '{}') as { id?: string; post_id?: string; error?: { message?: string } };
        if (fbRes.status < 200 || fbRes.status >= 300 || !fbData.id) {
          lastErr = fbData.error?.message || `FB photo HTTP ${fbRes.status}`;
          continue;
        }
        successCount += 1;
        lastId = fbData.post_id || fbData.id;
        lastUrl = `https://www.facebook.com/${pg.id}`;
      } else if (publicImageUrl) {
        const fbRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(pg.id)}/photos?access_token=${encodeURIComponent(tok)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: publicImageUrl, caption: input.caption, published: true }),
          },
        );
        const fbData = (await fbRes.json()) as { id?: string; post_id?: string; error?: { message?: string } };
        if (!fbRes.ok || !fbData.id) {
          lastErr = fbData.error?.message || `FB photo URL HTTP ${fbRes.status}`;
          continue;
        }
        successCount += 1;
        lastId = fbData.post_id || fbData.id;
        lastUrl = `https://www.facebook.com/${pg.id}`;
      } else {
        const fbRes = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(pg.id)}/feed?access_token=${encodeURIComponent(tok)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: input.caption }),
          },
        );
        const fbData = (await fbRes.json()) as { id?: string; error?: { message?: string } };
        if (!fbRes.ok || !fbData.id) {
          lastErr = fbData.error?.message || `FB feed HTTP ${fbRes.status}`;
          continue;
        }
        successCount += 1;
        lastId = fbData.id;
        lastUrl = `https://www.facebook.com/${pg.id}`;
      }
    } catch (e: unknown) {
      lastErr = e instanceof Error ? e.message : 'Facebook publish failed';
    }
  }

  return {
    ok: successCount > 0,
    externalPostId: lastId,
    publishedUrl: lastUrl,
    publishedCount: successCount,
    skippedIgNoImage,
    error: successCount > 0 ? undefined : lastErr || 'نەتوانرا پۆستەکە بڵاوبکرێتەوە.',
  };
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
    const allPosts: MetaOverviewPost[] = [];
    await Promise.all(
      input.pages.map(async (pg) => {
        const tok = pg.accessToken;
        if (!tok) return;

        if (input.platform === 'instagram' && pg.igAccount?.id) {
          const res = await fetch(
            `https://graph.facebook.com/v20.0/${pg.igAccount.id}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=15&access_token=${encodeURIComponent(tok)}`,
          );
          const json = (await res.json()) as {
            data?: Array<{
              id: string;
              caption?: string;
              media_type?: string;
              media_url?: string;
              thumbnail_url?: string;
              permalink?: string;
              timestamp?: string;
              like_count?: number;
              comments_count?: number;
            }>;
          };
          if (!Array.isArray(json.data)) return;
          const pageName = pg.igAccount.username
            ? `@${pg.igAccount.username}`
            : pg.igAccount.name || pg.name;
          const pageAvatar = pg.igAccount.profilePictureUrl || pg.pictureUrl;

          await Promise.all(
            json.data.map(async (m) => {
              let views = 0;
              try {
                const insRes = await fetch(
                  `https://graph.facebook.com/v20.0/${m.id}/insights?metric=views,reach&access_token=${encodeURIComponent(tok)}`,
                );
                const insJson = (await insRes.json()) as {
                  data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
                };
                if (Array.isArray(insJson.data)) {
                  const v = insJson.data.find((d) => d.name === 'views')?.values?.[0]?.value;
                  const reach = insJson.data.find((d) => d.name === 'reach')?.values?.[0]?.value;
                  views = Number(v ?? reach ?? 0) || 0;
                }
              } catch {}

              allPosts.push({
                id: m.id,
                pageId: pg.id,
                pageName,
                pageAvatar,
                platform: 'instagram',
                caption: m.caption || '',
                mediaUrl: m.thumbnail_url || m.media_url,
                mediaType: m.media_type === 'VIDEO' ? 'video' : m.media_url ? 'image' : 'text',
                permalink: m.permalink,
                likes: m.like_count || 0,
                comments: m.comments_count || 0,
                views,
                createdAt: m.timestamp || new Date().toISOString(),
              });
            }),
          );
        } else if (input.platform === 'facebook') {
          const res = await fetch(
            `https://graph.facebook.com/v20.0/${pg.id}/published_posts?fields=id,message,created_time,permalink_url,full_picture,likes.summary(true),comments.summary(true)&limit=15&access_token=${encodeURIComponent(tok)}`,
          );
          const json = (await res.json()) as {
            data?: Array<{
              id: string;
              message?: string;
              created_time?: string;
              permalink_url?: string;
              full_picture?: string;
              likes?: { summary?: { total_count?: number } };
              comments?: { summary?: { total_count?: number } };
            }>;
          };
          if (!Array.isArray(json.data)) return;
          for (const p of json.data) {
            allPosts.push({
              id: p.id,
              pageId: pg.id,
              pageName: pg.name,
              pageAvatar: pg.pictureUrl,
              platform: 'facebook',
              caption: p.message || '',
              mediaUrl: p.full_picture,
              mediaType: p.full_picture ? 'image' : 'text',
              permalink: p.permalink_url,
              likes: p.likes?.summary?.total_count || 0,
              comments: p.comments?.summary?.total_count || 0,
              views: 0,
              createdAt: p.created_time || new Date().toISOString(),
            });
          }
        }
      }),
    );

    allPosts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    return { ok: true, posts: allPosts };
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

export interface LivePageMetric {
  pageId: string;
  pageName: string;
  pageAvatar?: string;
  platform: 'instagram' | 'facebook';
  postsCount: number;
  likesCount: number;
  commentsCount: number;
  messagesCount: number;
  unreadMessagesCount: number;
}

export interface LiveCommentItem {
  id: string;
  postId: string;
  postCaption?: string;
  postImageUrl?: string;
  pageId: string;
  pageName: string;
  platform: 'instagram' | 'facebook';
  username: string;
  text: string;
  createdAt: string;
  accessToken: string;
  isReplied: boolean;
}

export interface LiveDmItem {
  conversationId: string;
  pageId: string;
  igUserId?: string;
  pageName: string;
  platform: 'instagram' | 'facebook';
  participantId?: string;
  participantName: string;
  lastMessage: string;
  lastMessageId?: string;
  unreadCount: number;
  messageCount: number;
  updatedAt: string;
  accessToken: string;
  isUnreplied: boolean;
}

export async function fetchBotLiveReportMetrics(input: {
  igPages: Array<{
    id: string;
    name: string;
    pictureUrl?: string;
    accessToken?: string;
    igAccount?: { id: string; username?: string; name?: string; profilePictureUrl?: string };
  }>;
  fbPages: Array<{
    id: string;
    name: string;
    pictureUrl?: string;
    accessToken?: string;
  }>;
  sinceMs?: number;
  untilMs?: number;
}): Promise<{
  ok: boolean;
  pageMetrics: LivePageMetric[];
  postsCount: number;
  likesCount: number;
  commentsCount: number;
  messagesCount: number;
  unreadMessagesCount: number;
}> {
  const pageMetrics: LivePageMetric[] = [];

  const withinRange = (iso?: string) => {
    if (!iso) return true;
    const t = new Date(iso).getTime();
    if (input.sinceMs && t < input.sinceMs) return false;
    if (input.untilMs && t > input.untilMs) return false;
    return true;
  };

  await Promise.all([
    ...input.igPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok || !pg.igAccount?.id) return;
      let postsCount = 0;
      let likesCount = 0;
      let commentsCount = 0;
      let messagesCount = 0;
      let unreadMessagesCount = 0;

      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${pg.igAccount.id}/media?fields=id,timestamp,like_count,comments_count&limit=25&access_token=${encodeURIComponent(tok)}`,
        );
        const json = (await res.json()) as {
          data?: Array<{ timestamp?: string; like_count?: number; comments_count?: number }>;
        };
        if (Array.isArray(json.data)) {
          for (const m of json.data) {
            if (!withinRange(m.timestamp)) continue;
            postsCount += 1;
            likesCount += m.like_count || 0;
            commentsCount += m.comments_count || 0;
          }
        }
      } catch {}

      try {
        const dmRes = await fetch(
          `https://graph.facebook.com/v20.0/${pg.id}/conversations?platform=instagram&fields=id,updated_time,message_count,unread_count&limit=25&access_token=${encodeURIComponent(tok)}`,
        );
        const dmJson = (await dmRes.json()) as {
          data?: Array<{ updated_time?: string; message_count?: number; unread_count?: number }>;
        };
        if (Array.isArray(dmJson.data)) {
          for (const c of dmJson.data) {
            if (!withinRange(c.updated_time)) continue;
            messagesCount += c.message_count || 1;
            unreadMessagesCount += c.unread_count || 0;
          }
        }
      } catch {}

      pageMetrics.push({
        pageId: pg.id,
        pageName: pg.igAccount.username ? `@${pg.igAccount.username}` : pg.igAccount.name || pg.name,
        pageAvatar: pg.igAccount.profilePictureUrl || pg.pictureUrl,
        platform: 'instagram',
        postsCount,
        likesCount,
        commentsCount,
        messagesCount,
        unreadMessagesCount,
      });
    }),
    ...input.fbPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok) return;
      let postsCount = 0;
      let likesCount = 0;
      let commentsCount = 0;
      let messagesCount = 0;
      let unreadMessagesCount = 0;

      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${pg.id}/published_posts?fields=id,created_time,likes.summary(true),comments.summary(true)&limit=25&access_token=${encodeURIComponent(tok)}`,
        );
        const json = (await res.json()) as {
          data?: Array<{
            created_time?: string;
            likes?: { summary?: { total_count?: number } };
            comments?: { summary?: { total_count?: number } };
          }>;
        };
        if (Array.isArray(json.data)) {
          for (const p of json.data) {
            if (!withinRange(p.created_time)) continue;
            postsCount += 1;
            likesCount += p.likes?.summary?.total_count || 0;
            commentsCount += p.comments?.summary?.total_count || 0;
          }
        }
      } catch {}

      try {
        const dmRes = await fetch(
          `https://graph.facebook.com/v20.0/${pg.id}/conversations?fields=id,updated_time,message_count,unread_count&limit=25&access_token=${encodeURIComponent(tok)}`,
        );
        const dmJson = (await dmRes.json()) as {
          data?: Array<{ updated_time?: string; message_count?: number; unread_count?: number }>;
        };
        if (Array.isArray(dmJson.data)) {
          for (const c of dmJson.data) {
            if (!withinRange(c.updated_time)) continue;
            messagesCount += c.message_count || 1;
            unreadMessagesCount += c.unread_count || 0;
          }
        }
      } catch {}

      pageMetrics.push({
        pageId: pg.id,
        pageName: pg.name,
        pageAvatar: pg.pictureUrl,
        platform: 'facebook',
        postsCount,
        likesCount,
        commentsCount,
        messagesCount,
        unreadMessagesCount,
      });
    }),
  ]);

  return {
    ok: true,
    pageMetrics,
    postsCount: pageMetrics.reduce((s, p) => s + p.postsCount, 0),
    likesCount: pageMetrics.reduce((s, p) => s + p.likesCount, 0),
    commentsCount: pageMetrics.reduce((s, p) => s + p.commentsCount, 0),
    messagesCount: pageMetrics.reduce((s, p) => s + p.messagesCount, 0),
    unreadMessagesCount: pageMetrics.reduce((s, p) => s + p.unreadMessagesCount, 0),
  };
}

export async function fetchLiveCommentsForActivePages(input: {
  igPages: Array<{
    id: string;
    name: string;
    accessToken?: string;
    igAccount?: { id: string; username?: string; name?: string };
  }>;
  fbPages: Array<{ id: string; name: string; accessToken?: string }>;
}): Promise<LiveCommentItem[]> {
  const items: LiveCommentItem[] = [];

  await Promise.all([
    ...input.igPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok || !pg.igAccount?.id) return;
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${pg.igAccount.id}/media?fields=id,caption,media_url,thumbnail_url,comments.limit(20){id,text,username,timestamp,replies.limit(5){id,username}}&limit=15&access_token=${encodeURIComponent(tok)}`,
        );
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            caption?: string;
            media_url?: string;
            thumbnail_url?: string;
            comments?: {
              data?: Array<{
                id: string;
                text?: string;
                username?: string;
                timestamp?: string;
                replies?: { data?: Array<{ id: string; username?: string }> };
              }>;
            };
          }>;
        };
        const ownUser = pg.igAccount.username?.toLowerCase();
        const pageName = pg.igAccount.username ? `@${pg.igAccount.username}` : pg.igAccount.name || pg.name;
        for (const m of json.data || []) {
          for (const c of m.comments?.data || []) {
            if (!c.text) continue;
            const hasReplies = Array.isArray(c.replies?.data) && c.replies.data.length > 0;
            const isOwn = Boolean(ownUser && c.username?.toLowerCase() === ownUser);
            items.push({
              id: c.id,
              postId: m.id,
              postCaption: m.caption,
              postImageUrl: m.thumbnail_url || m.media_url,
              pageId: pg.id,
              pageName,
              platform: 'instagram',
              username: c.username || 'Instagram User',
              text: c.text,
              createdAt: c.timestamp || new Date().toISOString(),
              accessToken: tok,
              isReplied: hasReplies || isOwn,
            });
          }
        }
      } catch {}
    }),
    ...input.fbPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok) return;
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${pg.id}/published_posts?fields=id,message,full_picture,comments.limit(20){id,message,from,created_time,comment_count}&limit=15&access_token=${encodeURIComponent(tok)}`,
        );
        const json = (await res.json()) as {
          data?: Array<{
            id: string;
            message?: string;
            full_picture?: string;
            comments?: {
              data?: Array<{ id: string; message?: string; from?: { id?: string; name?: string }; created_time?: string; comment_count?: number }>;
            };
          }>;
        };
        for (const p of json.data || []) {
          for (const c of p.comments?.data || []) {
            if (!c.message) continue;
            const isOwn = c.from?.id === pg.id;
            const hasReplies = (c.comment_count || 0) > 0;
            items.push({
              id: c.id,
              postId: p.id,
              postCaption: p.message,
              postImageUrl: p.full_picture,
              pageId: pg.id,
              pageName: pg.name,
              platform: 'facebook',
              username: c.from?.name || 'Facebook User',
              text: c.message,
              createdAt: c.created_time || new Date().toISOString(),
              accessToken: tok,
              isReplied: hasReplies || isOwn,
            });
          }
        }
      } catch {}
    }),
  ]);

  return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function replyToLiveComment(input: {
  commentId: string;
  message: string;
  platform: 'instagram' | 'facebook';
  accessToken: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const endpoint =
      input.platform === 'instagram'
        ? `https://graph.facebook.com/v20.0/${input.commentId}/replies?access_token=${encodeURIComponent(input.accessToken)}`
        : `https://graph.facebook.com/v20.0/${input.commentId}/comments?access_token=${encodeURIComponent(input.accessToken)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: input.message }),
    });
    const data = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok || data.error) {
      return { ok: false, error: data.error?.message || 'Reply failed' };
    }
    return { ok: true };
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}

export async function fetchLiveConversationsForActivePages(input: {
  igPages: Array<{
    id: string;
    name: string;
    accessToken?: string;
    igAccount?: { id: string; username?: string; name?: string };
  }>;
  fbPages: Array<{ id: string; name: string; accessToken?: string }>;
  onError?: (err: string) => void;
}): Promise<LiveDmItem[]> {
  const dms: LiveDmItem[] = [];

  await Promise.all([
    ...input.igPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok) return;
      const seenConvIds = new Set<string>();
      const folders = ['', '&folder=other'];
      for (const folderParam of folders) {
        try {
          const res = await fetch(
            `https://graph.facebook.com/v20.0/${pg.id}/conversations?platform=instagram${folderParam}&fields=id,updated_time,participants,messages.limit(1){id,message,from,created_time}&limit=15&access_token=${encodeURIComponent(tok)}`,
          );
          const json = (await res.json()) as {
            error?: { message?: string };
            data?: Array<{
              id: string;
              updated_time?: string;
              participants?: { data?: Array<{ id: string; username?: string; name?: string }> };
              messages?: { data?: Array<{ id?: string; message?: string; created_time?: string; from?: { id?: string; username?: string; name?: string } }> };
            }>;
          };
          if (json.error?.message) {
            if (!folderParam) {
              console.log('[BotDMs] IG error:', pg.name, json.error.message);
              input.onError?.(`IG (${pg.name}): ${json.error.message}`);
            }
            continue;
          }
          const pageName = pg.igAccount?.username ? `@${pg.igAccount.username}` : pg.name;
          for (const conv of json.data || []) {
            if (seenConvIds.has(conv.id)) continue;
            seenConvIds.add(conv.id);
            const other = conv.participants?.data?.find(
              (pt) =>
                pt.id !== pg.igAccount?.id &&
                pt.id !== pg.id &&
                (!pg.igAccount?.username || pt.username !== pg.igAccount.username),
            );
            const lastMsgObj = conv.messages?.data?.[0];
            const lastMsg = lastMsgObj?.message || '';
            const lastFromId = lastMsgObj?.from?.id;
            const isFromPageByUsername =
              Boolean(pg.igAccount?.username) &&
              lastMsgObj?.from?.username === pg.igAccount?.username;
            const isUnreplied =
              Boolean(lastFromId) &&
              lastFromId !== pg.id &&
              lastFromId !== pg.igAccount?.id &&
              !isFromPageByUsername;
            const resolvedParticipantId = (isUnreplied ? lastFromId : undefined) || other?.id;
            console.log(
              '[BotDMs] IG conv:',
              other?.username || other?.name || lastFromId,
              'unreplied=',
              isUnreplied,
              'msgTime=',
              lastMsgObj?.created_time || conv.updated_time,
              'text=',
              lastMsg.slice(0, 30),
            );
            dms.push({
              conversationId: conv.id,
              pageId: pg.id,
              igUserId: pg.igAccount?.id,
              pageName,
              platform: 'instagram',
              participantId: resolvedParticipantId,
              participantName:
                other?.username
                  ? `@${other.username}`
                  : other?.name || lastMsgObj?.from?.username || lastMsgObj?.from?.name || 'Instagram User',
              lastMessage: lastMsg,
              lastMessageId: lastMsgObj?.id,
              unreadCount: isUnreplied ? 1 : 0,
              messageCount: conv.messages?.data?.length || 1,
              updatedAt: lastMsgObj?.created_time || conv.updated_time || new Date().toISOString(),
              accessToken: tok,
              isUnreplied,
            });
          }
        } catch (e: unknown) {
          if (!folderParam) {
            input.onError?.(e instanceof Error ? e.message : 'IG conversations fetch failed');
          }
        }
      }
    }),
    ...input.fbPages.map(async (pg) => {
      const tok = pg.accessToken;
      if (!tok) return;
      try {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${pg.id}/conversations?fields=id,updated_time,participants,messages.limit(1){id,message,from,created_time}&limit=15&access_token=${encodeURIComponent(tok)}`,
        );
        const json = (await res.json()) as {
          error?: { message?: string };
          data?: Array<{
            id: string;
            updated_time?: string;
            participants?: { data?: Array<{ id: string; name?: string }> };
            messages?: { data?: Array<{ id?: string; message?: string; from?: { id?: string } }> };
          }>;
        };
        if (json.error?.message) {
          input.onError?.(`FB (${pg.name}): ${json.error.message}`);
          return;
        }
        for (const conv of json.data || []) {
          const other = conv.participants?.data?.find((pt) => pt.id !== pg.id);
          const lastMsgObj = conv.messages?.data?.[0];
          const lastMsg = lastMsgObj?.message || '';
          const lastFromId = lastMsgObj?.from?.id;
          const isUnreplied = Boolean(lastFromId) && lastFromId !== pg.id;
          dms.push({
            conversationId: conv.id,
            pageId: pg.id,
            pageName: pg.name,
            platform: 'facebook',
            participantId: other?.id,
            participantName: other?.name || 'Facebook User',
            lastMessage: lastMsg,
            lastMessageId: lastMsgObj?.id,
            unreadCount: isUnreplied ? 1 : 0,
            messageCount: conv.messages?.data?.length || 1,
            updatedAt: conv.updated_time || new Date().toISOString(),
            accessToken: tok,
            isUnreplied,
          });
        }
      } catch (e: unknown) {
        input.onError?.(e instanceof Error ? e.message : 'FB conversations fetch failed');
      }
    }),
  ]);

  return dms.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}

export async function sendLiveDmReply(input: {
  pageId: string;
  igUserId?: string;
  recipientId: string;
  message: string;
  accessToken: string;
  platform?: 'instagram' | 'facebook';
}): Promise<{ ok: boolean; error?: string }> {
  const payload: Record<string, unknown> = {
    recipient: { id: input.recipientId },
    message: { text: input.message },
    messaging_type: 'RESPONSE',
  };

  const trySend = async (nodeId: string) => {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${nodeId}/messages?access_token=${encodeURIComponent(input.accessToken)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
    const data = (await res.json()) as {
      message_id?: string;
      error?: { message?: string; code?: number; error_subcode?: number };
    };
    return { ok: res.ok && !data.error, data };
  };

  try {
    const first = await trySend(input.pageId);
    if (first.ok) return { ok: true };

    console.log(
      '[BotDMs] send fail on pageId',
      input.pageId,
      JSON.stringify(first.data?.error || {}),
    );

    if (input.platform === 'instagram' && input.igUserId && input.igUserId !== input.pageId) {
      const second = await trySend(input.igUserId);
      if (second.ok) return { ok: true };
      console.log(
        '[BotDMs] send fail on igUserId',
        input.igUserId,
        JSON.stringify(second.data?.error || {}),
      );
      return {
        ok: false,
        error: second.data?.error?.message || first.data?.error?.message || 'DM send failed',
      };
    }

    return { ok: false, error: first.data?.error?.message || 'DM send failed' };
  } catch (e: unknown) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' };
  }
}
