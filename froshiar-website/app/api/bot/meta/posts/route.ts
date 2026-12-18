import { NextRequest, NextResponse } from 'next/server';

interface PageInput {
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
}

interface PostsReq {
  pages: PageInput[];
  platform: 'instagram' | 'facebook';
}

export interface LiveSocialPost {
  id: string;
  pageId: string;
  pageName: string;
  pageAvatar?: string;
  platform: 'instagram' | 'facebook';
  caption: string;
  mediaUrl?: string;
  mediaType: 'image' | 'video' | 'text';
  permalink?: string;
  likes: number;
  comments: number;
  views: number;
  createdAt: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as PostsReq;
    const pages = Array.isArray(body.pages) ? body.pages : [];
    const platform = body.platform === 'facebook' ? 'facebook' : 'instagram';

    if (pages.length === 0) {
      return NextResponse.json({ ok: true, posts: [] });
    }

    const allPosts: LiveSocialPost[] = [];

    await Promise.all(
      pages.map(async (pg) => {
        const tok = pg.accessToken;
        if (!tok) return;

        if (platform === 'instagram' && pg.igAccount?.id) {
          try {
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

            const displayPage = pg.igAccount.username
              ? `@${pg.igAccount.username}`
              : pg.igAccount.name || pg.name;
            const avatar = pg.igAccount.profilePictureUrl || pg.pictureUrl;

            await Promise.all(
              json.data.map(async (m) => {
                let views = 0;
                // Try fetching views/reach/plays for video/reels or posts (graceful fallback)
                try {
                  const metric = m.media_type === 'VIDEO' ? 'plays,reach' : 'reach';
                  const insRes = await fetch(
                    `https://graph.facebook.com/v20.0/${m.id}/insights?metric=${metric}&access_token=${encodeURIComponent(tok)}`,
                  );
                  const insJson = (await insRes.json()) as {
                    data?: Array<{ name?: string; values?: Array<{ value?: number }> }>;
                  };
                  if (Array.isArray(insJson.data)) {
                    const plays = insJson.data.find((d) => d.name === 'plays')?.values?.[0]?.value;
                    const reach = insJson.data.find((d) => d.name === 'reach')?.values?.[0]?.value;
                    views = Number(plays ?? reach ?? 0) || 0;
                  }
                } catch {}

                allPosts.push({
                  id: m.id,
                  pageId: pg.id,
                  pageName: displayPage,
                  pageAvatar: avatar,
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
          } catch {}
        } else if (platform === 'facebook') {
          try {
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
          } catch {}
        }
      }),
    );

    allPosts.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    return NextResponse.json({ ok: true, posts: allPosts });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to fetch posts' },
      { status: 500 },
    );
  }
}
