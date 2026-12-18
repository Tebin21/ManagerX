import { NextRequest, NextResponse } from 'next/server';

interface PublishBody {
  platform: 'instagram' | 'facebook' | 'tiktok' | 'youtube';
  caption: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  scheduledAt?: string;
  connection: {
    accessToken?: string;
    pageId?: string;
    igUserId?: string;
    accountId?: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as PublishBody;
    const { platform, caption, mediaUrl, scheduledAt, connection } = body;
    const token = connection?.accessToken?.trim();

    if (!token) {
      return NextResponse.json(
        { ok: false, error: 'ئەم پلاتفۆرمە بە OAuth نەبەستراوەتەوە (Access Token نییە).' },
        { status: 400 },
      );
    }

    if (platform === 'facebook') {
      const pageId = connection.pageId || connection.accountId || 'me';
      const isHttpImage = Boolean(mediaUrl && /^https?:\/\//i.test(mediaUrl));
      const endpoint = isHttpImage
        ? `https://graph.facebook.com/v20.0/${pageId}/photos`
        : `https://graph.facebook.com/v20.0/${pageId}/feed`;

      const form = new URLSearchParams();
      form.set('access_token', token);
      if (isHttpImage) {
        form.set('url', mediaUrl!);
        form.set('caption', caption);
      } else {
        form.set('message', caption);
      }
      if (scheduledAt) {
        const unix = Math.floor(new Date(scheduledAt).getTime() / 1000);
        if (unix > Math.floor(Date.now() / 1000) + 600) {
          form.set('published', 'false');
          form.set('scheduled_publish_time', String(unix));
        }
      }

      const res = await fetch(endpoint, { method: 'POST', body: form });
      const data = (await res.json()) as { id?: string; post_id?: string; error?: { message?: string } };
      if (!res.ok || data.error) {
        return NextResponse.json(
          { ok: false, error: data.error?.message || 'Facebook publish failed' },
          { status: 400 },
        );
      }
      const postId = data.post_id || data.id || '';
      return NextResponse.json({
        ok: true,
        externalPostId: postId,
        publishedUrl: postId ? `https://facebook.com/${postId}` : undefined,
      });
    }

    if (platform === 'instagram') {
      const igId = connection.igUserId || connection.accountId;
      if (!igId) {
        return NextResponse.json(
          { ok: false, error: 'ناسنامەی Instagram Business (igUserId) نەدۆزرایەوە.' },
          { status: 400 },
        );
      }
      if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) {
        return NextResponse.json(
          {
            ok: false,
            error: 'ئینستاگرام API پێویستی بە لینکی گشتی وێنە یان ڤیدیۆ (https://...) هەیە بۆ بڵاوکردنەوە.',
          },
          { status: 400 },
        );
      }

      const createForm = new URLSearchParams();
      createForm.set('access_token', token);
      createForm.set('image_url', mediaUrl);
      createForm.set('caption', caption);

      const createRes = await fetch(`https://graph.facebook.com/v20.0/${igId}/media`, {
        method: 'POST',
        body: createForm,
      });
      const createData = (await createRes.json()) as { id?: string; error?: { message?: string } };
      if (!createRes.ok || !createData.id) {
        return NextResponse.json(
          { ok: false, error: createData.error?.message || 'Instagram container creation failed' },
          { status: 400 },
        );
      }

      const pubForm = new URLSearchParams();
      pubForm.set('access_token', token);
      pubForm.set('creation_id', createData.id);
      const pubRes = await fetch(`https://graph.facebook.com/v20.0/${igId}/media_publish`, {
        method: 'POST',
        body: pubForm,
      });
      const pubData = (await pubRes.json()) as { id?: string; error?: { message?: string } };
      if (!pubRes.ok || !pubData.id) {
        return NextResponse.json(
          { ok: false, error: pubData.error?.message || 'Instagram media_publish failed' },
          { status: 400 },
        );
      }
      return NextResponse.json({
        ok: true,
        externalPostId: pubData.id,
      });
    }

    if (platform === 'tiktok') {
      if (!mediaUrl || !/^https?:\/\//i.test(mediaUrl)) {
        return NextResponse.json(
          { ok: false, error: 'TikTok پێویستی بە لینکی ڤیدیۆ (https://...) هەیە.' },
          { status: 400 },
        );
      }
      const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify({
          post_info: { title: caption.slice(0, 150), privacy_level: 'PUBLIC_TO_EVERYONE' },
          source_info: { source: 'PULL_FROM_URL', video_url: mediaUrl },
        }),
      });
      const data = (await res.json()) as { data?: { publish_id?: string }; error?: { message?: string } };
      if (!res.ok || data.error?.message) {
        return NextResponse.json(
          { ok: false, error: data.error?.message || 'TikTok publish failed' },
          { status: 400 },
        );
      }
      return NextResponse.json({
        ok: true,
        externalPostId: data.data?.publish_id || '',
      });
    }

    return NextResponse.json(
      { ok: false, error: 'بۆ YouTube پێویستە فایلی ڤیدیۆ باربکرێت.' },
      { status: 400 },
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 },
    );
  }
}
