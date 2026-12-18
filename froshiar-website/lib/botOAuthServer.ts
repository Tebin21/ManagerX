import { doc, getDoc } from 'firebase/firestore';
import { getClientFirestore } from '@/lib/firebase';

export type SupportedOAuthPlatform = 'instagram' | 'facebook' | 'tiktok' | 'youtube';

export interface BotOAuthConfigServer {
  metaAppId: string;
  metaAppSecret: string;
  tiktokClientKey: string;
  tiktokClientSecret: string;
  youtubeClientId: string;
  youtubeClientSecret: string;
}

export async function getBotOAuthConfig(): Promise<BotOAuthConfigServer> {
  const fallback: BotOAuthConfigServer = {
    metaAppId: process.env.META_APP_ID || '',
    metaAppSecret: process.env.META_APP_SECRET || '',
    tiktokClientKey: process.env.TIKTOK_CLIENT_KEY || '',
    tiktokClientSecret: process.env.TIKTOK_CLIENT_SECRET || '',
    youtubeClientId: process.env.GOOGLE_CLIENT_ID || '',
    youtubeClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  };

  try {
    const db = getClientFirestore();
    if (!db) return fallback;
    const snap = await getDoc(doc(db, 'app_config', 'sponsor_settings'));
    if (!snap.exists()) return fallback;
    const data = snap.data() as { botOAuthConfig?: Partial<BotOAuthConfigServer> };
    const cfg = data?.botOAuthConfig || {};
    return {
      metaAppId: (cfg.metaAppId || fallback.metaAppId).trim(),
      metaAppSecret: (cfg.metaAppSecret || fallback.metaAppSecret).trim(),
      tiktokClientKey: (cfg.tiktokClientKey || fallback.tiktokClientKey).trim(),
      tiktokClientSecret: (cfg.tiktokClientSecret || fallback.tiktokClientSecret).trim(),
      youtubeClientId: (cfg.youtubeClientId || fallback.youtubeClientId).trim(),
      youtubeClientSecret: (cfg.youtubeClientSecret || fallback.youtubeClientSecret).trim(),
    };
  } catch {
    return fallback;
  }
}

export function encodeOAuthState(payload: {
  platform: SupportedOAuthPlatform;
  redirect: string;
  uid?: string;
}): string {
  return Buffer.from(JSON.stringify({ ...payload, ts: Date.now() }), 'utf8').toString('base64url');
}

export function decodeOAuthState(raw: string | null): {
  platform?: SupportedOAuthPlatform;
  redirect?: string;
  uid?: string;
} {
  if (!raw) return {};
  try {
    return JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return {};
  }
}

export function getCallbackUrl(platform: SupportedOAuthPlatform, origin?: string): string {
  const base = origin && origin.startsWith('http') ? origin.replace(/\/$/, '') : 'https://www.froshiar.store';
  return `${base}/api/bot/oauth/${platform}/callback`;
}
