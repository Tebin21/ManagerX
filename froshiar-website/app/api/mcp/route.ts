import { NextRequest, NextResponse } from 'next/server';
import { doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { getClientFirestore } from '@/lib/firebase';

export const dynamic = 'force-dynamic';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Session-Id, Accept',
};

interface McpSocialPage {
  platform: 'instagram' | 'facebook';
  pageId: string;
  pageName: string;
  igUserId?: string;
  igUsername?: string;
  accessToken: string;
}

interface McpSnapshot {
  syncedAt?: string;
  businessName?: string;
  currency?: string;
  exchangeRate?: number;
  summary?: Record<string, unknown>;
  products?: Array<Record<string, unknown>>;
  sales?: Array<Record<string, unknown>>;
  purchases?: Array<Record<string, unknown>>;
  debts?: Array<Record<string, unknown>>;
  expenses?: Array<Record<string, unknown>>;
  customers?: Array<Record<string, unknown>>;
  suppliers?: Array<Record<string, unknown>>;
}

interface McpConnectionDoc {
  uid?: string;
  email?: string;
  businessName?: string;
  enabled?: boolean;
  allowWrite?: boolean;
  socialPages?: McpSocialPage[];
  snapshot?: McpSnapshot;
  updatedAt?: string;
}

const MCP_TOOLS = [
  {
    name: 'get_business_summary',
    description:
      'Get the overall Froshiar store summary: total revenue, profit, purchases, expenses, product count, low-stock count, customer & supplier debts, exchange rate, and connected social pages.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_products',
    description:
      'Search and list inventory products from Froshiar with price, cost, stock quantity, barcode, and low-stock status.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional product name or barcode search filter' },
        low_stock_only: { type: 'boolean', description: 'If true, return only low-stock items' },
        limit: { type: 'number', description: 'Max items to return (default 25, max 100)' },
      },
    },
  },
  {
    name: 'list_sales',
    description: 'List recent sales transactions with invoice totals, discounts, payment method, and customer name.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max sales to return (default 25, max 100)' },
        payment_type: { type: 'string', description: 'Optional filter: cash, debt, or card' },
      },
    },
  },
  {
    name: 'list_purchases',
    description: 'List recent supplier purchase bills with totals, supplier name, and date.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max purchases to return (default 25, max 100)' },
      },
    },
  },
  {
    name: 'list_debts',
    description: 'List customer receivables and supplier payables with total, paid, and remaining amounts.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', description: 'Optional filter: customer or supplier' },
        unpaid_only: { type: 'boolean', description: 'If true, return only debts with remaining > 0' },
        limit: { type: 'number', description: 'Max debts to return (default 30, max 100)' },
      },
    },
  },
  {
    name: 'list_expenses',
    description: 'List store operating expenses with category, amount, notes, and date.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max expenses to return (default 25, max 100)' },
      },
    },
  },
  {
    name: 'list_customers',
    description: 'List or search customers in Froshiar with phone and balance.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Optional customer name or phone filter' },
        limit: { type: 'number', description: 'Max customers to return (default 30, max 100)' },
      },
    },
  },
  {
    name: 'list_social_messages',
    description:
      'Fetch live incoming Instagram & Facebook DMs (messages) from the user’s connected Froshiar Bot pages.',
    inputSchema: {
      type: 'object',
      properties: {
        unreplied_only: { type: 'boolean', description: 'If true, return only unreplied messages' },
      },
    },
  },
  {
    name: 'list_social_comments',
    description:
      'Fetch live Instagram & Facebook post comments from the user’s connected Froshiar Bot pages.',
    inputSchema: {
      type: 'object',
      properties: {
        unreplied_only: { type: 'boolean', description: 'If true, return only unreplied comments' },
      },
    },
  },
  {
    name: 'reply_social_comment',
    description:
      'Post a reply to a specific Instagram or Facebook comment as the connected page. Requires write permission enabled in Froshiar MCP settings.',
    inputSchema: {
      type: 'object',
      properties: {
        comment_id: { type: 'string', description: 'The Graph API comment ID' },
        platform: { type: 'string', enum: ['instagram', 'facebook'], description: 'Target platform' },
        page_id: { type: 'string', description: 'Optional pageId if multiple pages are connected' },
        message: { type: 'string', description: 'The reply text to post' },
      },
      required: ['comment_id', 'platform', 'message'],
    },
  },
  {
    name: 'reply_social_message',
    description:
      'Send a direct message (DM) reply to a user on Instagram or Facebook Messenger as the connected page. Requires write permission enabled in Froshiar MCP settings and the user must have messaged within the last 24 hours.',
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['instagram', 'facebook'], description: 'Target platform' },
        recipient_id: { type: 'string', description: 'The recipientId from list_social_messages' },
        page_id: { type: 'string', description: 'The pageId from list_social_messages' },
        message: { type: 'string', description: 'The DM reply text to send' },
      },
      required: ['platform', 'recipient_id', 'message'],
    },
  },
  {
    name: 'publish_social_post',
    description:
      'Publish a new post to connected Facebook Page or Instagram Business account (image_url required for Instagram). Requires write permission enabled in Froshiar MCP settings.',
    inputSchema: {
      type: 'object',
      properties: {
        platform: { type: 'string', enum: ['facebook', 'instagram'], description: 'Target platform' },
        caption: { type: 'string', description: 'Post caption / text' },
        image_url: { type: 'string', description: 'Public HTTPS image URL (required for Instagram)' },
        page_id: { type: 'string', description: 'Optional specific pageId' },
      },
      required: ['platform', 'caption'],
    },
  },
];

function extractToken(req: NextRequest): string {
  const auth = req.headers.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return (req.nextUrl.searchParams.get('token') || '').trim();
}

function jsonRpcOk(id: unknown, result: unknown) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, result },
    { status: 200, headers: CORS_HEADERS },
  );
}

function jsonRpcErr(id: unknown, code: number, message: string, httpStatus = 200) {
  return NextResponse.json(
    { jsonrpc: '2.0', id: id ?? null, error: { code, message } },
    { status: httpStatus, headers: CORS_HEADERS },
  );
}

async function fetchLiveSocialMessages(pages: McpSocialPage[], unrepliedOnly: boolean) {
  const results: Array<Record<string, unknown>> = [];
  await Promise.all(
    pages.map(async (pg) => {
      if (!pg.accessToken || !pg.pageId) return;
      const isIg = pg.platform === 'instagram';
      const folders = isIg ? ['', '&folder=other'] : [''];
      const seen = new Set<string>();
      for (const folder of folders) {
        try {
          const url = `https://graph.facebook.com/v20.0/${pg.pageId}/conversations?${
            isIg ? `platform=instagram${folder}&` : ''
          }fields=id,updated_time,participants,messages.limit(1){id,message,from,created_time}&limit=15&access_token=${encodeURIComponent(
            pg.accessToken,
          )}`;
          const res = await fetch(url);
          const json = (await res.json()) as {
            data?: Array<{
              id: string;
              updated_time?: string;
              participants?: { data?: Array<{ id: string; username?: string; name?: string }> };
              messages?: {
                data?: Array<{
                  id?: string;
                  message?: string;
                  created_time?: string;
                  from?: { id?: string; username?: string; name?: string };
                }>;
              };
            }>;
          };
          for (const conv of json.data || []) {
            if (seen.has(conv.id)) continue;
            seen.add(conv.id);
            const other = conv.participants?.data?.find(
              (pt) =>
                pt.id !== pg.pageId &&
                pt.id !== pg.igUserId &&
                (!pg.igUsername || pt.username !== pg.igUsername),
            );
            const last = conv.messages?.data?.[0];
            const fromId = last?.from?.id;
            const isFromPage =
              !fromId ||
              fromId === pg.pageId ||
              fromId === pg.igUserId ||
              Boolean(pg.igUsername && last?.from?.username === pg.igUsername);
            const isUnreplied = !isFromPage;
            if (unrepliedOnly && !isUnreplied) continue;
            results.push({
              platform: pg.platform,
              pageId: pg.pageId,
              pageName: pg.igUsername ? `@${pg.igUsername}` : pg.pageName,
              conversationId: conv.id,
              recipientId: (isUnreplied ? fromId : undefined) || other?.id,
              sender: other?.username ? `@${other.username}` : other?.name || last?.from?.name || 'User',
              message: last?.message || '',
              time: last?.created_time || conv.updated_time,
              unreplied: isUnreplied,
            });
          }
        } catch {
          // ignore individual page failure
        }
      }
    }),
  );
  return results;
}

async function fetchLiveSocialComments(pages: McpSocialPage[], unrepliedOnly: boolean) {
  const results: Array<Record<string, unknown>> = [];
  await Promise.all(
    pages.map(async (pg) => {
      if (!pg.accessToken) return;
      try {
        if (pg.platform === 'instagram' && pg.igUserId) {
          const res = await fetch(
            `https://graph.facebook.com/v20.0/${pg.igUserId}/media?fields=id,caption,comments.limit(20){id,text,username,timestamp,from,replies{id,from,username}}&limit=10&access_token=${encodeURIComponent(
              pg.accessToken,
            )}`,
          );
          const json = (await res.json()) as {
            data?: Array<{
              id: string;
              caption?: string;
              comments?: {
                data?: Array<{
                  id: string;
                  text?: string;
                  username?: string;
                  timestamp?: string;
                  from?: { id?: string; username?: string };
                  replies?: { data?: Array<{ id: string; username?: string; from?: { id?: string } }> };
                }>;
              };
            }>;
          };
          for (const media of json.data || []) {
            for (const c of media.comments?.data || []) {
              const isOwn =
                c.from?.id === pg.igUserId ||
                Boolean(pg.igUsername && (c.username === pg.igUsername || c.from?.username === pg.igUsername));
              if (isOwn) continue;
              const hasPageReply = Boolean(
                c.replies?.data?.some(
                  (r) =>
                    r.from?.id === pg.igUserId ||
                    Boolean(pg.igUsername && r.username === pg.igUsername),
                ),
              );
              if (unrepliedOnly && hasPageReply) continue;
              results.push({
                platform: 'instagram',
                pageId: pg.pageId,
                pageName: pg.igUsername ? `@${pg.igUsername}` : pg.pageName,
                commentId: c.id,
                username: c.username ? `@${c.username}` : 'User',
                text: c.text || '',
                postCaption: (media.caption || '').slice(0, 80),
                timestamp: c.timestamp,
                replied: hasPageReply,
              });
            }
          }
        } else if (pg.platform === 'facebook' && pg.pageId) {
          const res = await fetch(
            `https://graph.facebook.com/v20.0/${pg.pageId}/published_posts?fields=id,message,comments.limit(20){id,message,from,created_time,comments{id,from}}&limit=10&access_token=${encodeURIComponent(
              pg.accessToken,
            )}`,
          );
          const json = (await res.json()) as {
            data?: Array<{
              id: string;
              message?: string;
              comments?: {
                data?: Array<{
                  id: string;
                  message?: string;
                  created_time?: string;
                  from?: { id?: string; name?: string };
                  comments?: { data?: Array<{ id: string; from?: { id?: string } }> };
                }>;
              };
            }>;
          };
          for (const post of json.data || []) {
            for (const c of post.comments?.data || []) {
              if (c.from?.id === pg.pageId) continue;
              const hasPageReply = Boolean(c.comments?.data?.some((r) => r.from?.id === pg.pageId));
              if (unrepliedOnly && hasPageReply) continue;
              results.push({
                platform: 'facebook',
                pageId: pg.pageId,
                pageName: pg.pageName,
                commentId: c.id,
                username: c.from?.name || 'User',
                text: c.message || '',
                postCaption: (post.message || '').slice(0, 80),
                timestamp: c.created_time,
                replied: hasPageReply,
              });
            }
          }
        }
      } catch {
        // ignore individual failure
      }
    }),
  );
  return results;
}

async function runTool(
  name: string,
  args: Record<string, unknown>,
  conn: McpConnectionDoc,
): Promise<unknown> {
  const snap = conn.snapshot || {};
  const pages = conn.socialPages || [];

  switch (name) {
    case 'get_business_summary':
      return {
        businessName: snap.businessName || conn.businessName || 'Froshiar Store',
        syncedAt: snap.syncedAt || conn.updatedAt || null,
        currency: snap.currency || 'IQD',
        exchangeRate: snap.exchangeRate || 1500,
        summary: snap.summary || {},
        connectedSocialPages: pages.map((p) => ({
          platform: p.platform,
          pageId: p.pageId,
          pageName: p.igUsername ? `@${p.igUsername}` : p.pageName,
        })),
        writeEnabled: Boolean(conn.allowWrite),
      };

    case 'list_products': {
      const q = String(args.query || '').trim().toLowerCase();
      const lowOnly = Boolean(args.low_stock_only);
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      let list = snap.products || [];
      if (q) {
        list = list.filter(
          (p) =>
            String(p.name || '').toLowerCase().includes(q) ||
            String(p.barcode || '').toLowerCase().includes(q) ||
            String(p.category || '').toLowerCase().includes(q),
        );
      }
      if (lowOnly) {
        list = list.filter((p) => Number(p.stock || 0) <= Number(p.minStock || 5));
      }
      return { totalMatched: list.length, products: list.slice(0, limit) };
    }

    case 'list_sales': {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const pay = String(args.payment_type || '').trim().toLowerCase();
      let list = snap.sales || [];
      if (pay) {
        list = list.filter((s) => String(s.paymentMethod || '').toLowerCase() === pay);
      }
      return { total: list.length, sales: list.slice(0, limit) };
    }

    case 'list_purchases': {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const list = snap.purchases || [];
      return { total: list.length, purchases: list.slice(0, limit) };
    }

    case 'list_debts': {
      const kind = String(args.kind || '').trim().toLowerCase();
      const unpaidOnly = Boolean(args.unpaid_only);
      const limit = Math.min(Math.max(Number(args.limit) || 30, 1), 100);
      let list = snap.debts || [];
      if (kind) list = list.filter((d) => String(d.kind || '').toLowerCase() === kind);
      if (unpaidOnly) list = list.filter((d) => Number(d.remaining || 0) > 0);
      return { total: list.length, debts: list.slice(0, limit) };
    }

    case 'list_expenses': {
      const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 100);
      const list = snap.expenses || [];
      return { total: list.length, expenses: list.slice(0, limit) };
    }

    case 'list_customers': {
      const q = String(args.query || '').trim().toLowerCase();
      const limit = Math.min(Math.max(Number(args.limit) || 30, 1), 100);
      let list = snap.customers || [];
      if (q) {
        list = list.filter(
          (c) =>
            String(c.name || '').toLowerCase().includes(q) ||
            String(c.phone || '').toLowerCase().includes(q),
        );
      }
      return { total: list.length, customers: list.slice(0, limit) };
    }

    case 'list_social_messages': {
      if (pages.length === 0) return { error: 'No connected social pages synced to MCP yet.' };
      const msgs = await fetchLiveSocialMessages(pages, Boolean(args.unreplied_only));
      return { total: msgs.length, messages: msgs };
    }

    case 'list_social_comments': {
      if (pages.length === 0) return { error: 'No connected social pages synced to MCP yet.' };
      const comments = await fetchLiveSocialComments(pages, Boolean(args.unreplied_only));
      return { total: comments.length, comments };
    }

    case 'reply_social_comment': {
      if (!conn.allowWrite) {
        return { error: 'Write actions are disabled in Froshiar MCP settings. Enable "Allow AI Write Actions" in the app.' };
      }
      const platform = String(args.platform || '') as 'instagram' | 'facebook';
      const commentId = String(args.comment_id || '');
      const message = String(args.message || '');
      const pageId = args.page_id ? String(args.page_id) : undefined;
      const pg = pages.find((p) => p.platform === platform && (!pageId || p.pageId === pageId));
      if (!pg?.accessToken) return { error: `No connected ${platform} page token found.` };
      const edge = platform === 'instagram' ? 'replies' : 'comments';
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(commentId)}/${edge}?access_token=${encodeURIComponent(
          pg.accessToken,
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message }),
        },
      );
      const data = await res.json();
      return { ok: res.ok && !data?.error, result: data };
    }

    case 'reply_social_message': {
      if (!conn.allowWrite) {
        return { error: 'Write actions are disabled in Froshiar MCP settings. Enable "Allow AI Write Actions" in the app.' };
      }
      const platform = String(args.platform || '') as 'instagram' | 'facebook';
      const recipientId = String(args.recipient_id || '');
      const message = String(args.message || '');
      const pageId = args.page_id ? String(args.page_id) : undefined;
      const pg = pages.find((p) => p.platform === platform && (!pageId || p.pageId === pageId));
      if (!pg?.accessToken || !pg.pageId) return { error: `No connected ${platform} page token found.` };
      if (!recipientId) return { error: 'recipient_id is required.' };

      const payload = {
        recipient: { id: recipientId },
        message: { text: message },
        messaging_type: 'RESPONSE',
      };
      const trySend = async (nodeId: string) => {
        const res = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(nodeId)}/messages?access_token=${encodeURIComponent(
            pg.accessToken,
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
        );
        const data = (await res.json()) as { message_id?: string; error?: { message?: string } };
        return { ok: res.ok && !data?.error, data };
      };

      const first = await trySend(pg.pageId);
      if (first.ok) return { ok: true, result: first.data };
      if (platform === 'instagram' && pg.igUserId && pg.igUserId !== pg.pageId) {
        const second = await trySend(pg.igUserId);
        return { ok: second.ok, result: second.data };
      }
      return { ok: false, result: first.data };
    }

    case 'publish_social_post': {
      if (!conn.allowWrite) {
        return { error: 'Write actions are disabled in Froshiar MCP settings. Enable "Allow AI Write Actions" in the app.' };
      }
      const platform = String(args.platform || '') as 'instagram' | 'facebook';
      const caption = String(args.caption || '');
      const imageUrl = args.image_url ? String(args.image_url) : undefined;
      const pageId = args.page_id ? String(args.page_id) : undefined;
      const pg = pages.find((p) => p.platform === platform && (!pageId || p.pageId === pageId));
      if (!pg?.accessToken) return { error: `No connected ${platform} page token found.` };

      if (platform === 'instagram') {
        if (!pg.igUserId) return { error: 'Instagram Business Account ID missing.' };
        if (!imageUrl) return { error: 'image_url (public HTTPS URL) is required to publish on Instagram.' };
        const cRes = await fetch(
          `https://graph.facebook.com/v20.0/${pg.igUserId}/media?access_token=${encodeURIComponent(pg.accessToken)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ image_url: imageUrl, caption }),
          },
        );
        const cData = (await cRes.json()) as { id?: string; error?: unknown };
        if (!cRes.ok || !cData.id) return { ok: false, error: cData.error || 'Failed to create IG media container' };
        const pRes = await fetch(
          `https://graph.facebook.com/v20.0/${pg.igUserId}/media_publish?access_token=${encodeURIComponent(
            pg.accessToken,
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ creation_id: cData.id }),
          },
        );
        const pData = await pRes.json();
        return { ok: pRes.ok && !pData?.error, result: pData };
      } else {
        const endpoint = imageUrl ? 'photos' : 'feed';
        const body = imageUrl ? { url: imageUrl, caption, published: true } : { message: caption };
        const fRes = await fetch(
          `https://graph.facebook.com/v20.0/${pg.pageId}/${endpoint}?access_token=${encodeURIComponent(
            pg.accessToken,
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          },
        );
        const fData = await fRes.json();
        return { ok: fRes.ok && !fData?.error, result: fData };
      }
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const token = extractToken(req);
  const accept = req.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('event: endpoint\ndata: /api/mcp\n\n'));
        controller.close();
      },
    });
    return new NextResponse(stream, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
      },
    });
  }

  return NextResponse.json(
    {
      name: 'Froshiar MCP Server',
      version: '1.0.0',
      protocol: 'Model Context Protocol (StreamableHTTP)',
      authenticated: Boolean(token),
      toolsCount: MCP_TOOLS.length,
      tools: MCP_TOOLS.map((t) => t.name),
    },
    { status: 200, headers: CORS_HEADERS },
  );
}

export async function POST(req: NextRequest) {
  let body: { jsonrpc?: string; id?: unknown; method?: string; params?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return jsonRpcErr(null, -32700, 'Parse error', 400);
  }

  const method = body?.method || '';
  const id = body?.id;

  // Notifications don't require an id or response payload
  if (method.startsWith('notifications/')) {
    return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === 'initialize') {
    const requestedProto =
      typeof body?.params?.protocolVersion === 'string'
        ? body.params.protocolVersion
        : '2025-03-26';
    return jsonRpcOk(id, {
      protocolVersion: requestedProto,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
      serverInfo: {
        name: 'Froshiar MCP',
        version: '1.0.0',
      },
    });
  }

  if (method === 'ping') {
    return jsonRpcOk(id, {});
  }

  const token = extractToken(req);
  if (!token) {
    return jsonRpcErr(
      id,
      -32001,
      'Missing MCP token. Pass Authorization: Bearer <token> or ?token=<token> in the MCP URL.',
      401,
    );
  }

  const db = getClientFirestore();
  if (!db) {
    return jsonRpcErr(id, -32603, 'Firestore unavailable', 500);
  }

  const snapDoc = await getDoc(doc(db, 'mcp_connections', token));
  if (!snapDoc.exists()) {
    return jsonRpcErr(id, -32001, 'Invalid MCP token.', 401);
  }

  const conn = snapDoc.data() as McpConnectionDoc;
  if (conn.enabled === false) {
    return jsonRpcErr(id, -32003, 'MCP access is currently paused by the user in Froshiar.', 403);
  }

  if (method === 'tools/list') {
    return jsonRpcOk(id, { tools: MCP_TOOLS });
  }

  if (method === 'resources/list') {
    return jsonRpcOk(id, {
      resources: [
        {
          uri: 'froshiar://summary',
          name: 'Froshiar Store Summary',
          description: 'Live synced business summary from Froshiar POS',
          mimeType: 'application/json',
        },
      ],
    });
  }

  if (method === 'resources/read') {
    const summaryData = await runTool('get_business_summary', {}, conn);
    return jsonRpcOk(id, {
      contents: [
        {
          uri: 'froshiar://summary',
          mimeType: 'application/json',
          text: JSON.stringify(summaryData, null, 2),
        },
      ],
    });
  }

  if (method === 'tools/call') {
    const toolName = String(body?.params?.name || '');
    const toolArgs = (body?.params?.arguments as Record<string, unknown>) || {};
    try {
      const output = await runTool(toolName, toolArgs, conn);
      updateDoc(doc(db, 'mcp_connections', token), {
        callCount: increment(1),
        lastUsedAt: new Date().toISOString(),
      }).catch(() => {});
      return jsonRpcOk(id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify(output, null, 2),
          },
        ],
      });
    } catch (e: unknown) {
      return jsonRpcOk(id, {
        isError: true,
        content: [
          {
            type: 'text',
            text: e instanceof Error ? e.message : 'Tool execution failed',
          },
        ],
      });
    }
  }

  return jsonRpcErr(id, -32601, `Method not found: ${method}`);
}
