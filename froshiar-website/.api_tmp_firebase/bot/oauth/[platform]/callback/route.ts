import { NextRequest, NextResponse } from 'next/server';
import {
  decodeOAuthState,
  getBotOAuthConfig,
  getCallbackUrl,
  type SupportedOAuthPlatform,
} from '@/lib/botOAuthServer';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  const typedPlatform = platform as SupportedOAuthPlatform;
  const sp = req.nextUrl.searchParams;
  const code = sp.get('code');
  const oauthErr = sp.get('error') || sp.get('error_description');
  const state = decodeOAuthState(sp.get('state'));
  const appRedirect = state.redirect || 'froshiar://bot/oauth-callback';

  const buildBackUrl = (params: Record<string, string>) => {
    const sep = appRedirect.includes('?') ? '&' : '?';
    const qs = new URLSearchParams(params).toString();
    return `${appRedirect}${sep}${qs}`;
  };

  if (oauthErr || !code) {
    return NextResponse.redirect(
      buildBackUrl({
        status: 'error',
        platform: typedPlatform,
        reason: oauthErr || 'cancelled',
      }),
    );
  }

  const cfg = await getBotOAuthConfig();
  const callbackUri = getCallbackUrl(typedPlatform, req.nextUrl.origin);

  try {
    if (typedPlatform === 'facebook' || typedPlatform === 'instagram') {
      const tokenUrl = new URL('https://graph.facebook.com/v20.0/oauth/access_token');
      tokenUrl.searchParams.set('client_id', cfg.metaAppId);
      tokenUrl.searchParams.set('redirect_uri', callbackUri);
      tokenUrl.searchParams.set('client_secret', cfg.metaAppSecret);
      tokenUrl.searchParams.set('code', code);

      const tokRes = await fetch(tokenUrl.toString());
      const tokData = (await tokRes.json()) as { access_token?: string; error?: { message?: string } };
      if (!tokRes.ok || !tokData.access_token) {
        return NextResponse.redirect(
          buildBackUrl({
            status: 'error',
            platform: typedPlatform,
            reason: tokData.error?.message || 'token_exchange_failed',
          }),
        );
      }

      const userAccessToken = tokData.access_token;
      let meName = '';
      try {
        const meRes = await fetch(
          `https://graph.facebook.com/v20.0/me?fields=id,name&access_token=${encodeURIComponent(userAccessToken)}`,
        );
        const meJson = (await meRes.json()) as { name?: string };
        meName = meJson.name || '';
      } catch {}

      let pagesJson: {
        data?: Array<{
          id: string;
          name: string;
          access_token?: string;
          instagram_business_account?: { id: string; username?: string };
        }>;
      } = {};

      try {
        const pagesRes = await fetch(
          `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50&access_token=${encodeURIComponent(userAccessToken)}`,
        );
        pagesJson = await pagesRes.json();
        if (!pagesJson.data) {
          const basicRes = await fetch(
            `https://graph.facebook.com/v20.0/me/accounts?fields=id,name,access_token&limit=50&access_token=${encodeURIComponent(userAccessToken)}`,
          );
          pagesJson = await basicRes.json();
        }
      } catch {}

      const firstPage = pagesJson.data?.[0];
      const pageAccessToken = firstPage?.access_token || userAccessToken;
      const pageId = firstPage?.id || '';
      const igUserId = firstPage?.instagram_business_account?.id || '';
      const accountName =
        typedPlatform === 'instagram'
          ? firstPage?.instagram_business_account?.username
            ? `@${firstPage.instagram_business_account.username}`
            : firstPage?.name || meName || 'Instagram Business'
          : firstPage?.name || meName || 'Facebook Page';

      return NextResponse.redirect(
        buildBackUrl({
          status: 'ok',
          platform: typedPlatform,
          accountName,
          accountId: typedPlatform === 'instagram' ? igUserId || pageId : pageId,
          accessToken: pageAccessToken,
          userAccessToken,
          pageId,
          igUserId,
        }),
      );
    }

    if (typedPlatform === 'tiktok') {
      const tokRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: cfg.tiktokClientKey,
          client_secret: cfg.tiktokClientSecret,
          code,
          grant_type: 'authorization_code',
          redirect_uri: callbackUri,
        }),
      });
      const tokData = (await tokRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        open_id?: string;
        error_description?: string;
      };
      if (!tokRes.ok || !tokData.access_token) {
        return NextResponse.redirect(
          buildBackUrl({
            status: 'error',
            platform: 'tiktok',
            reason: tokData.error_description || 'tiktok_token_failed',
          }),
        );
      }
      return NextResponse.redirect(
        buildBackUrl({
          status: 'ok',
          platform: 'tiktok',
          accountName: 'TikTok Account',
          accountId: tokData.open_id || '',
          accessToken: tokData.access_token,
          refreshToken: tokData.refresh_token || '',
        }),
      );
    }

    // YouTube (Google OAuth)
    const tokRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: cfg.youtubeClientId,
        client_secret: cfg.youtubeClientSecret,
        redirect_uri: callbackUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokData = (await tokRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      error_description?: string;
    };
    if (!tokRes.ok || !tokData.access_token) {
      return NextResponse.redirect(
        buildBackUrl({
          status: 'error',
          platform: 'youtube',
          reason: tokData.error_description || 'youtube_token_failed',
        }),
      );
    }

    let channelName = 'YouTube Channel';
    let channelId = '';
    try {
      const chRes = await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', {
        headers: { Authorization: `Bearer ${tokData.access_token}` },
      });
      const chJson = (await chRes.json()) as {
        items?: Array<{ id: string; snippet?: { title?: string } }>;
      };
      if (chJson.items?.[0]) {
        channelId = chJson.items[0].id;
        channelName = chJson.items[0].snippet?.title || channelName;
      }
    } catch {}

    return NextResponse.redirect(
      buildBackUrl({
        status: 'ok',
        platform: 'youtube',
        accountName: channelName,
        accountId: channelId,
        accessToken: tokData.access_token,
        refreshToken: tokData.refresh_token || '',
      }),
    );
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'oauth_exception';
    return NextResponse.redirect(
      buildBackUrl({
        status: 'error',
        platform: typedPlatform,
        reason: msg,
      }),
    );
  }
}
