import { NextRequest, NextResponse } from 'next/server';
import { getBotOAuthConfig } from '@/lib/botOAuthServer';

interface OverviewReq {
  userAccessToken?: string;
  accessToken?: string;
  activePageId?: string;
  platform?: 'instagram' | 'facebook';
}

interface RawMetaPage {
  id: string;
  name: string;
  access_token?: string;
  fan_count?: number;
  followers_count?: number;
  picture?: { data?: { url?: string } };
  instagram_business_account?: {
    id: string;
    username?: string;
    name?: string;
    profile_picture_url?: string;
    followers_count?: number;
    media_count?: number;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as OverviewReq;
    const token = (body.userAccessToken || body.accessToken || '').trim();
    if (!token) {
      return NextResponse.json({ ok: false, error: 'Missing access token' }, { status: 400 });
    }

    let meName = '';
    try {
      const meRes = await fetch(
        `https://graph.facebook.com/v20.0/me?fields=id,name&access_token=${encodeURIComponent(token)}`,
      );
      const meData = (await meRes.json()) as { name?: string };
      meName = meData.name || '';
    } catch {}

    let rawPages: RawMetaPage[] = [];
    let apiError: string | undefined;

    const richRes = await fetch(
      `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,picture{url},fan_count,followers_count,access_token,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}&limit=50&access_token=${encodeURIComponent(token)}`,
    );
    const richJson = (await richRes.json()) as {
      data?: RawMetaPage[];
      error?: { message?: string };
    };

    if (Array.isArray(richJson.data)) {
      rawPages = richJson.data;
    } else {
      // Step 2: try IG fields without fan_count/followers_count
      const igOnlyRes = await fetch(
        `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,picture{url},access_token,instagram_business_account{id,username,name,profile_picture_url}&limit=50&access_token=${encodeURIComponent(token)}`,
      );
      const igOnlyJson = (await igOnlyRes.json()) as {
        data?: RawMetaPage[];
        error?: { message?: string };
      };
      if (Array.isArray(igOnlyJson.data)) {
        rawPages = igOnlyJson.data;
        apiError = richJson.error?.message;
      } else {
        // Step 3: minimal Facebook Pages fields
        const basicRes = await fetch(
          `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,picture{url},access_token&limit=50&access_token=${encodeURIComponent(token)}`,
        );
        const basicJson = (await basicRes.json()) as {
          data?: RawMetaPage[];
          error?: { message?: string };
        };
        if (Array.isArray(basicJson.data)) {
          rawPages = basicJson.data;
          apiError = igOnlyJson.error?.message || richJson.error?.message;
        } else {
          apiError = basicJson.error?.message || igOnlyJson.error?.message || richJson.error?.message;
        }
      }
    }

    // Also check Business Portfolio owned_pages / client_pages if business_management is granted
    try {
      const bizRes = await fetch(
        `https://graph.facebook.com/v20.0/me/businesses?fields=id,name,owned_pages{id,name,picture{url},access_token,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}},client_pages{id,name,picture{url},access_token,instagram_business_account{id,username,name,profile_picture_url}}&limit=20&access_token=${encodeURIComponent(token)}`,
      );
      const bizJson = (await bizRes.json()) as {
        data?: Array<{
          owned_pages?: { data?: RawMetaPage[] };
          client_pages?: { data?: RawMetaPage[] };
        }>;
      };
      if (Array.isArray(bizJson.data)) {
        const seenIds = new Set(rawPages.map((p) => p.id));
        for (const biz of bizJson.data) {
          for (const list of [biz.owned_pages?.data, biz.client_pages?.data]) {
            if (!Array.isArray(list)) continue;
            for (const pg of list) {
              if (!seenIds.has(pg.id)) {
                seenIds.add(pg.id);
                rawPages.push(pg);
              }
            }
          }
        }
      }
    } catch {}

    // Step 4: Inspect granular_scopes via debug_token (catches Page IDs & IG IDs selected in Facebook Login for Business)
    const directIgAccounts: Array<NonNullable<RawMetaPage['instagram_business_account']>> = [];
    try {
      const cfg = await getBotOAuthConfig();
      if (cfg.metaAppId && cfg.metaAppSecret) {
        const dbgRes = await fetch(
          `https://graph.facebook.com/v20.0/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(`${cfg.metaAppId}|${cfg.metaAppSecret}`)}`,
        );
        const dbgJson = (await dbgRes.json()) as {
          data?: {
            granular_scopes?: Array<{ scope?: string; target_ids?: string[] }>;
          };
        };
        const scopes = dbgJson.data?.granular_scopes || [];
        const pageIds = new Set<string>();
        const igIds = new Set<string>();
        for (const gs of scopes) {
          const ids = gs.target_ids || [];
          if (gs.scope?.startsWith('instagram_')) {
            ids.forEach((id) => igIds.add(id));
          } else if (gs.scope?.startsWith('pages_')) {
            ids.forEach((id) => pageIds.add(id));
          }
        }

        const existingPageIds = new Set(rawPages.map((p) => p.id));
        for (const pid of pageIds) {
          if (existingPageIds.has(pid)) continue;
          try {
            const pRes = await fetch(
              `https://graph.facebook.com/v20.0/${pid}?fields=id,name,picture{url},access_token,instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count}&access_token=${encodeURIComponent(token)}`,
            );
            const pData = (await pRes.json()) as RawMetaPage & { error?: { message?: string } };
            if (pData.id) {
              existingPageIds.add(pData.id);
              rawPages.push(pData);
            }
          } catch {}
        }

        for (const igId of igIds) {
          try {
            const igRes = await fetch(
              `https://graph.facebook.com/v20.0/${igId}?fields=id,username,name,profile_picture_url,followers_count,media_count&access_token=${encodeURIComponent(token)}`,
            );
            const igData = (await igRes.json()) as NonNullable<RawMetaPage['instagram_business_account']> & {
              error?: { message?: string };
            };
            if (igData.id) {
              directIgAccounts.push(igData);
            } else if (igData.error?.message && !apiError) {
              apiError = igData.error.message;
            }
          } catch {}
        }
      }
    } catch {}

    const mappedPages = await Promise.all(
      rawPages.map(async (p, idx) => {
        let ig = p.instagram_business_account;
        if (!ig && p.access_token) {
          try {
            const pgRes = await fetch(
              `https://graph.facebook.com/v20.0/${p.id}?fields=instagram_business_account{id,username,name,profile_picture_url,followers_count,media_count},connected_instagram_account{id,username,name,profile_picture_url}&access_token=${encodeURIComponent(p.access_token)}`,
            );
            const pgJson = (await pgRes.json()) as {
              instagram_business_account?: RawMetaPage['instagram_business_account'];
              connected_instagram_account?: RawMetaPage['instagram_business_account'];
              error?: { message?: string };
            };
            ig = pgJson.instagram_business_account || pgJson.connected_instagram_account;
            if (!ig && pgJson.error?.message && !apiError) {
              apiError = pgJson.error.message;
            }
          } catch {}
        }

        return {
          id: p.id,
          name: p.name,
          pictureUrl: p.picture?.data?.url,
          accessToken: p.access_token || token,
          followersCount: p.followers_count ?? p.fan_count,
          active: body.activePageId ? p.id === body.activePageId : idx === 0,
          igAccount: ig
            ? {
                id: ig.id,
                username: ig.username,
                name: ig.name,
                profilePictureUrl: ig.profile_picture_url,
                followersCount: ig.followers_count,
                mediaCount: ig.media_count,
              }
            : undefined,
        };
      }),
    );

    // Add any direct IG accounts found via granular_scopes that weren't already attached to a Page
    const attachedIgIds = new Set(mappedPages.map((p) => p.igAccount?.id).filter(Boolean));
    for (const ig of directIgAccounts) {
      if (!attachedIgIds.has(ig.id)) {
        mappedPages.push({
          id: ig.id,
          name: ig.name || (ig.username ? `@${ig.username}` : 'Instagram Account'),
          pictureUrl: ig.profile_picture_url,
          accessToken: token,
          followersCount: ig.followers_count,
          active: mappedPages.length === 0,
          igAccount: {
            id: ig.id,
            username: ig.username,
            name: ig.name,
            profilePictureUrl: ig.profile_picture_url,
            followersCount: ig.followers_count,
            mediaCount: ig.media_count,
          },
        });
      }
    }

    // Strict separation: Instagram tab only returns pages that have an Instagram Business account
    const pages =
      body.platform === 'instagram'
        ? mappedPages.filter((p) => Boolean(p.igAccount?.id))
        : mappedPages;

    const targetPage = pages.find((p) => p.active) || pages[0];
    let postsCount = targetPage?.igAccount?.mediaCount || 0;
    let commentsCount = 0;
    let messagesCount = 0;
    const followersCount =
      (body.platform === 'instagram'
        ? targetPage?.igAccount?.followersCount
        : targetPage?.followersCount) || 0;

    const recentPosts: Array<{
      id: string;
      caption: string;
      mediaUrl?: string;
      permalink?: string;
      likes: number;
      comments: number;
      createdAt: string;
      platform: 'instagram' | 'facebook';
    }> = [];

    if (targetPage) {
      const pageTok = targetPage.accessToken || token;

      // Try fetching IG media if Instagram is targeted and IG account exists
      if (body.platform === 'instagram' && targetPage.igAccount?.id) {
        try {
          const igRes = await fetch(
            `https://graph.facebook.com/v20.0/${targetPage.igAccount.id}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count&limit=15&access_token=${encodeURIComponent(pageTok)}`,
          );
          const igJson = (await igRes.json()) as {
            data?: Array<{
              id: string;
              caption?: string;
              media_url?: string;
              thumbnail_url?: string;
              permalink?: string;
              timestamp?: string;
              like_count?: number;
              comments_count?: number;
            }>;
          };
          if (Array.isArray(igJson.data)) {
            postsCount = Math.max(postsCount, igJson.data.length);
            for (const m of igJson.data) {
              commentsCount += m.comments_count || 0;
              recentPosts.push({
                id: m.id,
                caption: m.caption || '',
                mediaUrl: m.media_url || m.thumbnail_url,
                permalink: m.permalink,
                likes: m.like_count || 0,
                comments: m.comments_count || 0,
                createdAt: m.timestamp || new Date().toISOString(),
                platform: 'instagram',
              });
            }
          }
        } catch {}
      }

      // Also try Facebook Page published_posts
      if (recentPosts.length === 0) {
        try {
          const fbRes = await fetch(
            `https://graph.facebook.com/v20.0/${targetPage.id}/published_posts?fields=id,message,created_time,permalink_url,full_picture,likes.summary(true),comments.summary(true)&limit=15&access_token=${encodeURIComponent(pageTok)}`,
          );
          const fbJson = (await fbRes.json()) as {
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
          if (Array.isArray(fbJson.data)) {
            postsCount = Math.max(postsCount, fbJson.data.length);
            for (const p of fbJson.data) {
              const cCount = p.comments?.summary?.total_count || 0;
              commentsCount += cCount;
              recentPosts.push({
                id: p.id,
                caption: p.message || '',
                mediaUrl: p.full_picture,
                permalink: p.permalink_url,
                likes: p.likes?.summary?.total_count || 0,
                comments: cCount,
                createdAt: p.created_time || new Date().toISOString(),
                platform: 'facebook',
              });
            }
          }
        } catch {}
      }

      // Try Page inbox conversations count
      try {
        const msgRes = await fetch(
          `https://graph.facebook.com/v20.0/${targetPage.id}/conversations?fields=id&limit=25&access_token=${encodeURIComponent(pageTok)}`,
        );
        const msgJson = (await msgRes.json()) as { data?: Array<{ id: string }> };
        if (Array.isArray(msgJson.data)) {
          messagesCount = msgJson.data.length;
        }
      } catch {}
    }

    return NextResponse.json({
      ok: true,
      meName,
      pages,
      stats: {
        postsCount,
        commentsCount,
        messagesCount,
        followersCount,
        syncedAt: new Date().toISOString(),
      },
      posts: recentPosts,
      notice: apiError || (body.platform === 'instagram' && pages.length === 0 ? `Pages found: ${rawPages.length}, IG linked: 0` : undefined),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to fetch Meta overview' },
      { status: 500 },
    );
  }
}
