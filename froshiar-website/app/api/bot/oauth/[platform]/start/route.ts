import { NextRequest, NextResponse } from 'next/server';
import {
  encodeOAuthState,
  getBotOAuthConfig,
  getCallbackUrl,
  type SupportedOAuthPlatform,
} from '@/lib/botOAuthServer';

const VALID_PLATFORMS: SupportedOAuthPlatform[] = ['instagram', 'facebook', 'tiktok', 'youtube'];

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform } = await context.params;
  if (!VALID_PLATFORMS.includes(platform as SupportedOAuthPlatform)) {
    return NextResponse.json({ error: 'Unsupported platform' }, { status: 400 });
  }
  const typedPlatform = platform as SupportedOAuthPlatform;
  const searchParams = req.nextUrl.searchParams;
  const appRedirect = searchParams.get('redirect') || 'froshiar://bot/oauth-callback';
  const uid = searchParams.get('uid') || '';

  const cfg = await getBotOAuthConfig();
  const origin = req.nextUrl.origin;
  const callbackUri = getCallbackUrl(typedPlatform, origin);
  const state = encodeOAuthState({ platform: typedPlatform, redirect: appRedirect, uid });

  if (typedPlatform === 'instagram' || typedPlatform === 'facebook') {
    if (!cfg.metaAppId || !cfg.metaAppSecret) {
      return renderNotConfiguredHtml(typedPlatform, appRedirect);
    }
    const scope =
      typedPlatform === 'instagram'
        ? 'instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_messages,instagram_manage_insights,pages_show_list,pages_read_engagement,business_management,public_profile'
        : 'pages_show_list,pages_read_engagement,pages_manage_posts,pages_messaging,business_management,public_profile';
    const authUrl = new URL('https://www.facebook.com/v20.0/dialog/oauth');
    authUrl.searchParams.set('client_id', cfg.metaAppId);
    authUrl.searchParams.set('redirect_uri', callbackUri);
    authUrl.searchParams.set('scope', scope);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('state', state);
    return NextResponse.redirect(authUrl.toString());
  }

  if (typedPlatform === 'tiktok') {
    if (!cfg.tiktokClientKey || !cfg.tiktokClientSecret) {
      return renderNotConfiguredHtml(typedPlatform, appRedirect);
    }
    const authUrl = new URL('https://www.tiktok.com/v2/auth/authorize/');
    authUrl.searchParams.set('client_key', cfg.tiktokClientKey);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'user.info.basic,video.publish,video.list');
    authUrl.searchParams.set('redirect_uri', callbackUri);
    authUrl.searchParams.set('state', state);
    return NextResponse.redirect(authUrl.toString());
  }

  if (!cfg.youtubeClientId || !cfg.youtubeClientSecret) {
    return renderNotConfiguredHtml(typedPlatform, appRedirect);
  }
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', cfg.youtubeClientId);
  authUrl.searchParams.set('redirect_uri', callbackUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set(
    'scope',
    'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl',
  );
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('state', state);
  return NextResponse.redirect(authUrl.toString());
}

function renderNotConfiguredHtml(platform: string, appRedirect: string) {
  const backUrl = `${appRedirect}?status=error&platform=${encodeURIComponent(platform)}&reason=missing_config`;
  const html = `<!DOCTYPE html>
<html dir="rtl" lang="ku">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>کلیل دانەنراوە</title>
  <style>
    body { font-family: -apple-system, sans-serif; background: #0F172A; color: #F8FAFC; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
    .card { max-width: 420px; background: #1E293B; border: 1px solid #334155; border-radius: 20px; padding: 24px; }
    h2 { margin: 0 0 10px; font-size: 18px; color: #FBBF24; }
    p { margin: 0 0 18px; font-size: 14px; line-height: 1.7; color: #CBD5E1; }
    a { display: inline-block; background: #D4AF37; color: #0F172A; text-decoration: none; font-weight: 700; padding: 12px 22px; border-radius: 12px; }
  </style>
</head>
<body>
  <div class="card">
    <h2>کلیلی API بۆ ${platform.toUpperCase()} دانەنراوە</h2>
    <p>تکایە لە ئەدمین پانێڵ (بەشی ڕەبتی پلاتفۆرمەکان OAuth) کلیلەکانی ${platform.toUpperCase()} دابنێ پاشان دووبارە هەوڵبدەرەوە.</p>
    <a href="${backUrl}">گەڕانەوە بۆ فرۆشیار</a>
  </div>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
