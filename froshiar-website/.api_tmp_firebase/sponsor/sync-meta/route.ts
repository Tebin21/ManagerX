import { NextRequest, NextResponse } from 'next/server';
import { collection, doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { getClientFirestore } from '@/lib/firebase';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

interface MetaAction {
  action_type?: string;
  value?: string;
}

interface MetaInsight {
  spend?: string;
  impressions?: string;
  reach?: string;
  clicks?: string;
  actions?: MetaAction[];
}

interface MetaCampaignRow {
  id: string;
  name?: string;
  status?: string;
  insights?: { data?: MetaInsight[] };
}

function extractMetricsFromInsight(insight?: MetaInsight) {
  if (!insight) return null;
  const spent = Number(insight.spend || 0);
  const views = Number(insight.impressions || 0);
  const reach = Number(insight.reach || 0);
  const clicks = Number(insight.clicks || 0);
  const msgActionTypes = new Set([
    'onsite_conversion.messaging_conversation_started_7d',
    'onsite_conversion.messaging_first_reply',
  ]);
  const messages = (insight.actions || []).reduce((sum, a) => {
    if (a.action_type && msgActionTypes.has(a.action_type)) {
      return sum + (Number(a.value || 0) || 0);
    }
    return sum;
  }, 0);

  return {
    spent: Number(spent.toFixed(2)),
    views: Math.round(views),
    reach: Math.round(reach),
    clicks: Math.round(clicks),
    messages: Math.round(messages),
  };
}

async function runMetaSync() {
  const db = getClientFirestore();
  if (!db) {
    return { ok: false, error: 'Firestore not initialized', syncedCount: 0, checkedCount: 0 };
  }

  const settingsSnap = await getDoc(doc(db, 'app_config', 'sponsor_settings'));
  const settingsData = (settingsSnap.exists() ? settingsSnap.data() : {}) as {
    metaMarketingToken?: string;
    metaAdAccountId?: string;
  };

  const token = (settingsData.metaMarketingToken || process.env.META_MARKETING_TOKEN || '').trim();
  const rawAdAccount = (settingsData.metaAdAccountId || process.env.META_AD_ACCOUNT_ID || '').trim();
  const adAccountId = rawAdAccount
    ? rawAdAccount.startsWith('act_')
      ? rawAdAccount
      : `act_${rawAdAccount}`
    : '';

  if (!token) {
    return {
      ok: false,
      error: 'Missing Meta Marketing Access Token in Sponsor Settings.',
      syncedCount: 0,
      checkedCount: 0,
    };
  }

  const q = query(collection(db, 'sponsor_campaigns'), where('status', '==', 'active'));
  const snap = await getDocs(q);

  const activeCampaigns = snap.docs
    .map((d): Record<string, unknown> & { id: string } => ({
      ...(d.data() as Record<string, unknown>),
      id: d.id,
    }))
    .filter((c) => {
      const p = String(c.platform || '');
      return p === 'facebook' || p === 'instagram' || p === 'facebook_instagram';
    });

  if (activeCampaigns.length === 0) {
    return { ok: true, syncedCount: 0, checkedCount: 0, message: 'No active Meta campaigns.' };
  }

  // Optionally fetch all account campaigns once for auto-matching by Froshiar campaign ID in name
  let accountCampaigns: MetaCampaignRow[] = [];
  if (adAccountId) {
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        adAccountId
      )}/campaigns?fields=id,name,status,insights.date_preset(maximum){spend,impressions,reach,clicks,actions}&limit=100&access_token=${encodeURIComponent(
        token
      )}`;
      const res = await fetch(url, { cache: 'no-store' });
      const json = (await res.json()) as { data?: MetaCampaignRow[] };
      if (Array.isArray(json.data)) {
        accountCampaigns = json.data;
      }
    } catch {
      // Fall back to direct metaCampaignId lookups
    }
  }

  let syncedCount = 0;
  const errors: string[] = [];

  for (const cmp of activeCampaigns) {
    const metaCampaignId = String(cmp.metaCampaignId || '').trim();
    let matchedInsight: MetaInsight | undefined;
    let resolvedMetaId = metaCampaignId;

    if (metaCampaignId) {
      const cached = accountCampaigns.find((m) => m.id === metaCampaignId);
      if (cached?.insights?.data?.[0]) {
        matchedInsight = cached.insights.data[0];
      } else {
        try {
          const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(
            metaCampaignId
          )}/insights?fields=spend,impressions,reach,clicks,actions&date_preset=maximum&access_token=${encodeURIComponent(
            token
          )}`;
          const res = await fetch(url, { cache: 'no-store' });
          const json = (await res.json()) as { data?: MetaInsight[]; error?: { message?: string } };
          if (json.error?.message) {
            errors.push(`${cmp.id}: ${json.error.message}`);
          } else {
            matchedInsight = json.data?.[0];
          }
        } catch (err) {
          errors.push(`${cmp.id}: ${err instanceof Error ? err.message : 'Fetch error'}`);
        }
      }
    } else if (accountCampaigns.length > 0) {
      const match = accountCampaigns.find(
        (m) => m.name && m.name.toLowerCase().includes(cmp.id.toLowerCase())
      );
      if (match) {
        resolvedMetaId = match.id;
        matchedInsight = match.insights?.data?.[0];
      }
    }

    const metrics = extractMetricsFromInsight(matchedInsight);
    if (metrics) {
      await updateDoc(doc(db, 'sponsor_campaigns', cmp.id), {
        metrics,
        ...(resolvedMetaId ? { metaCampaignId: resolvedMetaId } : {}),
        metricsSyncedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      syncedCount += 1;
    }
  }

  return {
    ok: true,
    syncedCount,
    checkedCount: activeCampaigns.length,
    errors: errors.length > 0 ? errors : undefined,
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(_req: NextRequest) {
  try {
    const result = await runMetaSync();
    return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Meta sync failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function POST(_req: NextRequest) {
  try {
    const result = await runMetaSync();
    return NextResponse.json(result, { status: result.ok ? 200 : 400, headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Meta sync failed' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
