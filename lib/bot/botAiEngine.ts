import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirebaseFirestore, doc, runTransaction } from '@/lib/firebase';
import type { BotPlatform } from './types';

export interface BotAiAction {
  type: 'publish_post' | 'auto_reply_setup' | 'reply_unreplied_comments' | 'reply_unreplied_dms';
  platform: BotPlatform;
  caption: string;
  mediaType: 'image' | 'video' | 'text';
  autoReplyComments: boolean;
  autoReplyMessages: boolean;
  headline: string;
  sampleCommentReply: string;
  sampleDmReply: string;
}

export interface BotChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  choices?: string[];
  action?: BotAiAction | null;
  source?: 'gemini' | 'openai' | 'local';
  imageUri?: string;
  imageBase64?: string;
  audioBase64?: string;
  audioDurationSec?: number;
  isVoice?: boolean;
}

export interface BotChatSession {
  id: string;
  title: string;
  messages: BotChatMessage[];
  updatedAt: string;
}

export interface BotChatTurnResult {
  reply: string;
  choices: string[];
  action: BotAiAction | null;
  source?: 'gemini' | 'openai' | 'local';
  hasError?: boolean;
}

function getBotChatsKey(email?: string | null): string {
  const clean = (email || 'guest').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  return `@froshiar_bot_chats_${clean}`;
}

export async function loadUserBotChats(email?: string | null): Promise<BotChatSession[]> {
  try {
    const raw = await AsyncStorage.getItem(getBotChatsKey(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveUserBotChats(
  email: string | null | undefined,
  sessions: BotChatSession[]
): Promise<void> {
  try {
    const compact = sessions.slice(0, 30).map((s) => ({
      ...s,
      messages: s.messages.map(({ imageBase64, audioBase64, ...rest }) => rest),
    }));
    await AsyncStorage.setItem(getBotChatsKey(email), JSON.stringify(compact));
  } catch {}
}

export async function clearUserBotChats(email?: string | null): Promise<void> {
  try {
    await AsyncStorage.removeItem(getBotChatsKey(email));
  } catch {}
}

async function fetchLiveAiConfigFallback(): Promise<{
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
}> {
  try {
    const res = await fetch(
      'https://firestore.googleapis.com/v1/projects/managerx-bac3a/databases/(default)/documents/app_config/sponsor_settings'
    );
    if (!res.ok) return {};
    const data = await res.json();
    const f = data?.fields || {};
    return {
      aiProvider: f.aiProvider?.stringValue === 'openai' ? 'openai' : 'gemini',
      aiApiKey: f.aiApiKey?.stringValue?.trim() || '',
      aiModel: f.aiModel?.stringValue?.trim() || '',
    };
  } catch {
    return {};
  }
}

async function recordBotTelemetry(entry: {
  status: 'ok' | 'error';
  provider: 'gemini' | 'openai';
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  errorMessage?: string;
  userEmail?: string;
}) {
  try {
    const db = getFirebaseFirestore();
    const statsRef = doc(db, 'app_config', 'sponsor_ai_stats');
    const nowIso = new Date().toISOString();
    const logItem = {
      id: `bot_log_${Date.now()}`,
      status: entry.status,
      provider: entry.provider,
      model: entry.model,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      totalTokens: entry.totalTokens,
      errorMessage: entry.errorMessage || '',
      userEmail: entry.userEmail || '',
      createdAt: nowIso,
    };

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(statsRef);
      const cur = snap.exists() ? (snap.data() as any) : {};
      const prevLogs = Array.isArray(cur.recentLogs) ? cur.recentLogs : [];
      const nextLogs = [logItem, ...prevLogs].slice(0, 25);

      tx.set(
        statsRef,
        {
          totalRequests: (Number(cur.totalRequests) || 0) + 1,
          successCount: (Number(cur.successCount) || 0) + (entry.status === 'ok' ? 1 : 0),
          errorCount: (Number(cur.errorCount) || 0) + (entry.status === 'error' ? 1 : 0),
          promptTokens: (Number(cur.promptTokens) || 0) + entry.promptTokens,
          completionTokens: (Number(cur.completionTokens) || 0) + entry.completionTokens,
          totalTokens: (Number(cur.totalTokens) || 0) + entry.totalTokens,
          lastStatus: entry.status,
          lastError: entry.errorMessage || '',
          lastProvider: entry.provider,
          lastModel: entry.model,
          lastUsedAt: nowIso,
          recentLogs: nextLogs,
        },
        { merge: true }
      );
    });
  } catch {}
}

const VALID_PLATFORMS: BotPlatform[] = [
  'instagram',
  'facebook',
  'facebook_instagram',
  'tiktok',
  'youtube',
];

function sanitizeBotAction(raw: any, lang: 'ku' | 'ar' | 'en'): BotAiAction | null {
  if (!raw || typeof raw !== 'object') return null;
  const platform: BotPlatform = VALID_PLATFORMS.includes(raw.platform)
    ? raw.platform
    : 'facebook_instagram';
  const mediaType: 'image' | 'video' | 'text' =
    raw.mediaType === 'video' || raw.mediaType === 'text' || raw.mediaType === 'image'
      ? raw.mediaType
      : 'image';

  const validTypes = ['publish_post', 'auto_reply_setup', 'reply_unreplied_comments', 'reply_unreplied_dms'];
  const actionType = validTypes.includes(raw.type) ? raw.type : 'publish_post';

  return {
    type: actionType,
    platform,
    caption:
      typeof raw.caption === 'string' && raw.caption.trim()
        ? raw.caption.trim()
        : lang === 'ar'
        ? 'عرض جديد ومميز متوفر الآن! راسلنا على الخاص للتفاصيل.'
        : lang === 'ku'
        ? 'بەرهەم و ئۆفەری نوێ گەیشت! بۆ داواکردن و زانینی نرخ نامە بنێرە 💬'
        : 'New offer available now! Message us for details.',
    mediaType,
    autoReplyComments: raw.autoReplyComments !== false,
    autoReplyMessages: raw.autoReplyMessages !== false,
    headline:
      typeof raw.headline === 'string' && raw.headline.trim()
        ? raw.headline.trim()
        : lang === 'ku'
        ? 'پۆست و وەڵامدانەوەی ئۆتۆماتیک ئامادەیە'
        : 'Ready-to-Publish Bot Action',
    sampleCommentReply:
      typeof raw.sampleCommentReply === 'string' && raw.sampleCommentReply.trim()
        ? raw.sampleCommentReply.trim()
        : lang === 'ku'
        ? 'سڵاو بەڕێز، وردەکاری و نرخمان بۆ ناردیتە ناو نامە 📩'
        : 'Thank you! Sent full details to your DM.',
    sampleDmReply:
      typeof raw.sampleDmReply === 'string' && raw.sampleDmReply.trim()
        ? raw.sampleDmReply.trim()
        : lang === 'ku'
        ? 'بەخێربێیت! چۆن دەتوانین یارمەتیت بدەین؟ گەیاندنمان بۆ هەموو شارەکان هەیە 🚚'
        : 'Welcome! How can we help you today?',
  };
}

export async function chatWithBotAiAsync(params: {
  history: BotChatMessage[];
  lang: 'ku' | 'ar' | 'en';
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
  userEmail?: string;
  connectedPages?: string[];
  businessName?: string;
  liveInboxContext?: string;
}): Promise<BotChatTurnResult> {
  const errorFallback: BotChatTurnResult = {
    reply: '',
    choices: [],
    action: null,
    source: 'local',
    hasError: true,
  };

  let apiKey = params.aiApiKey?.trim();
  let cfgProvider = params.aiProvider;
  let cfgModel = params.aiModel;

  if (!apiKey) {
    const live = await fetchLiveAiConfigFallback();
    apiKey = live.aiApiKey;
    if (!cfgProvider) cfgProvider = live.aiProvider;
    if (!cfgModel) cfgModel = live.aiModel;
  }

  if (!apiKey) return errorFallback;

  const provider = cfgProvider || (apiKey.startsWith('sk-') ? 'openai' : 'gemini');
  const defaultLangName =
    params.lang === 'ar' ? 'Arabic' : params.lang === 'en' ? 'English' : 'Kurdish Sorani';

  const connectedInfo =
    params.connectedPages && params.connectedPages.length > 0
      ? `Active Connected Pages/Accounts: ${params.connectedPages.join(', ')}.`
      : 'No active pages connected yet.';
  const bizInfo = params.businessName ? `Business Name: ${params.businessName}.` : '';
  const inboxInfo = params.liveInboxContext ? `\nLive Real-Time Inbox Data:\n${params.liveInboxContext}\n` : '';

  const systemInstruction = `You are Froshiar Bot AI, an intelligent MCP-inspired social media automation assistant inside Froshiar (Iraq & Kurdistan).
${bizInfo}
${connectedInfo}
${inboxInfo}
Capabilities:
- Auto-reply to customer comments & DMs (messages) across Instagram, Facebook, TikTok, and YouTube.
- If the user asks about comments or unreplied comments/DMs, use the Live Real-Time Inbox Data above to list exact counts, usernames, and comment text accurately!
- If the user asks you to reply to all unreplied comments as the page ("وەڵام بدەرەوە بە ناوی پەیج"), set action.type = "reply_unreplied_comments" (or "reply_unreplied_dms" for DMs) so the user gets a 1-tap button to send all replies directly as the Page!
- Write high-converting captions, hashtags, comment replies, and DM sales replies tailored to the user's connected pages.
- Create & publish/schedule image, video, or text posts with persuasive captions.
- Language auto-detection: detect the language of the user's latest message (text or voice: Kurdish Sorani, Arabic, or English) and reply in that exact same language (default to ${defaultLangName}).
- If the user attaches a photo, analyze what is in the photo carefully and IMMEDIATELY suggest an engaging caption with relevant hashtags + comment/DM auto-reply templates AND return "action" with type="publish_post" and mediaType="image" (choosing "facebook_instagram" if both IG and FB pages are active, or "instagram"/"facebook" based on connected pages) so the user can review/edit and publish in 1 tap!
- Ask 1 concise follow-up question with 2-4 clickable "choices" only when details are missing for a text-only request, OR set "action" when ready to publish or activate auto-replies.

Return ONLY valid JSON (no markdown, no code fences) with this exact shape:
{
  "reply": string,
  "choices": array of 0-4 short clickable strings,
  "action": null OR {
    "type": "publish_post" | "auto_reply_setup" | "reply_unreplied_comments" | "reply_unreplied_dms",
    "platform": "instagram" | "facebook" | "facebook_instagram" | "tiktok" | "youtube",
    "caption": string (ready-to-post caption in user's language),
    "mediaType": "image" | "video" | "text",
    "autoReplyComments": boolean,
    "autoReplyMessages": boolean,
    "headline": string,
    "sampleCommentReply": string,
    "sampleDmReply": string
  }
}`;

  try {
    let rawJsonText: string | undefined;
    let modelUsed =
      cfgModel?.trim() || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite');
    let promptTokens = 0;
    let completionTokens = 0;
    let totalTokens = 0;
    let lastError = '';

    if (provider === 'openai') {
      const model = modelUsed;
      const openAiMessages = params.history.map((m, idx) => {
        const isLast = idx === params.history.length - 1;
        const extraCtx = isLast && params.liveInboxContext ? `\n\n[LIVE INBOX DATA]\n${params.liveInboxContext}` : '';
        if (m.role === 'user' && m.imageBase64) {
          return {
            role: 'user',
            content: [
              { type: 'text', text: (m.text || 'Create a social post and auto-reply for this photo.') + extraCtx },
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${m.imageBase64}` } },
            ],
          };
        }
        return { role: m.role, content: `${m.text}${extraCtx}` };
      });
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: systemInstruction }, ...openAiMessages],
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        lastError = `OpenAI HTTP ${res.status}: ${errText.slice(0, 180)}`;
        recordBotTelemetry({
          status: 'error',
          provider,
          model,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          errorMessage: lastError,
          userEmail: params.userEmail,
        });
        return errorFallback;
      }
      const json = await res.json();
      rawJsonText = json?.choices?.[0]?.message?.content;
      promptTokens = Number(json?.usage?.prompt_tokens) || 0;
      completionTokens = Number(json?.usage?.completion_tokens) || 0;
      totalTokens = Number(json?.usage?.total_tokens) || promptTokens + completionTokens;
    } else {
      const requestedModel = cfgModel?.trim() || 'gemini-3.5-flash-lite';
      const candidateModels = Array.from(
        new Set([
          requestedModel,
          'gemini-3.5-flash-lite',
          'gemini-flash-latest',
          'gemini-3-flash-preview',
        ])
      );

      const geminiContents = [
        { role: 'user', parts: [{ text: systemInstruction }] },
        ...params.history.map((m, idx) => {
          const isLast = idx === params.history.length - 1;
          const extraCtx = isLast && params.liveInboxContext ? `\n\n[LIVE INBOX DATA]\n${params.liveInboxContext}` : '';
          const parts: any[] = [];
          if (m.text?.trim() || extraCtx) parts.push({ text: `${m.text || ''}${extraCtx}` });
          if (m.imageBase64) parts.push({ inlineData: { mimeType: 'image/jpeg', data: m.imageBase64 } });
          if (m.audioBase64) {
            parts.push({ inlineData: { mimeType: 'audio/mp4', data: m.audioBase64 } });
            if (!m.text?.trim()) {
              parts.push({
                text: 'Listen to this voice message (Kurdish Sorani, Arabic, or English) and respond in the same language.',
              });
            }
          }
          if (parts.length === 0) parts.push({ text: '...' });
          return { role: m.role === 'user' ? 'user' : 'model', parts };
        }),
      ];

      for (const model of candidateModels) {
        modelUsed = model;
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: geminiContents,
              generationConfig: {
                temperature: 0.55,
                responseMimeType: 'application/json',
              },
            }),
          }
        );
        if (res.ok) {
          const json = await res.json();
          rawJsonText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          promptTokens = Number(json?.usageMetadata?.promptTokenCount) || 0;
          completionTokens = Number(json?.usageMetadata?.candidatesTokenCount) || 0;
          totalTokens =
            Number(json?.usageMetadata?.totalTokenCount) || promptTokens + completionTokens;
          if (rawJsonText) break;
        } else {
          const errText = await res.text().catch(() => '');
          lastError = `Gemini (${model}) HTTP ${res.status}: ${errText.slice(0, 180)}`;
        }
      }
    }

    if (!rawJsonText) {
      recordBotTelemetry({
        status: 'error',
        provider,
        model: modelUsed,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        errorMessage: lastError || 'Empty AI response',
        userEmail: params.userEmail,
      });
      return errorFallback;
    }

    const cleaned = rawJsonText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);

    recordBotTelemetry({
      status: 'ok',
      provider,
      model: modelUsed,
      promptTokens,
      completionTokens,
      totalTokens,
      userEmail: params.userEmail,
    });

    return {
      reply: typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : '',
      choices: Array.isArray(parsed.choices)
        ? parsed.choices.filter((c: unknown) => typeof c === 'string').slice(0, 4)
        : [],
      action: parsed.action ? sanitizeBotAction(parsed.action, params.lang) : null,
      source: provider,
      hasError: false,
    };
  } catch (err: any) {
    recordBotTelemetry({
      status: 'error',
      provider,
      model: cfgModel?.trim() || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-3.5-flash-lite'),
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      errorMessage: err?.message ? String(err.message).slice(0, 180) : 'Network error',
      userEmail: params.userEmail,
    });
    return errorFallback;
  }
}

export function applyDmTemplateVariables(
  template: string,
  senderName?: string,
  pageName?: string,
): string {
  const cleanName = (senderName || '').trim() || 'هاوڕێ';
  const firstName = cleanName.split(/\s+/)[0] || cleanName;
  const cleanPage = (pageName || '').trim() || 'Froshiar';
  return template
    .replace(/(\S)(\{name\}|\{ناو\}|\{full_name\})/gi, '$1 $2')
    .replace(/\{name\}|\{ناو\}/gi, firstName)
    .replace(/\{full_name\}/gi, cleanName)
    .replace(/(\S)(\{page\}|\{پەیج\})/gi, '$1 $2')
    .replace(/\{page\}|\{پەیج\}/gi, cleanPage);
}

export async function generateBatchRepliesAsync(params: {
  items: Array<{ id: string; sender: string; text: string; context?: string; pageName?: string }>;
  kind: 'comments' | 'dms';
  lang: 'ku' | 'ar' | 'en';
  aiProvider?: 'gemini' | 'openai';
  aiApiKey?: string;
  aiModel?: string;
  businessName?: string;
  dmGreetingTemplate?: string;
  dmBusinessInfo?: string;
  dmIncludeSenderName?: boolean;
}): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (params.items.length === 0) return out;

  let apiKey = params.aiApiKey?.trim();
  let cfgProvider = params.aiProvider;
  let cfgModel = params.aiModel;
  if (!apiKey) {
    const live = await fetchLiveAiConfigFallback();
    apiKey = live.aiApiKey;
    if (!cfgProvider) cfgProvider = live.aiProvider;
    if (!cfgModel) cfgModel = live.aiModel;
  }
  if (!apiKey) return out;

  const provider = cfgProvider || (apiKey.startsWith('sk-') ? 'openai' : 'gemini');
  const defaultLang = params.lang === 'ar' ? 'Arabic' : params.lang === 'en' ? 'English' : 'Kurdish Sorani';

  const compactItems = params.items.slice(0, 25).map((it) => ({
    id: it.id,
    sender: it.sender,
    text: it.text,
    post: (it.context || '').slice(0, 80),
    page: it.pageName || '',
    personalizedGreeting:
      params.kind === 'dms' && params.dmGreetingTemplate?.trim()
        ? applyDmTemplateVariables(params.dmGreetingTemplate, it.sender, it.pageName || params.businessName || '')
        : undefined,
  }));

  const dmCustomBlock =
    params.kind === 'dms'
      ? `
DM Auto-Reply Customization:
${params.dmIncludeSenderName !== false ? '- Address the sender by their first/display name naturally at the start of the reply.' : ''}
${params.dmGreetingTemplate?.trim() ? `- Start each DM reply using the item's "personalizedGreeting" (adapted naturally to the sender's language if needed).` : ''}
${params.dmBusinessInfo?.trim() ? `- Use ONLY this verified store/business info provided by the owner when answering questions (prices, location, delivery, phone, details):\n"""\n${params.dmBusinessInfo.trim()}\n"""` : ''}`
      : '';

  const prompt = `You are replying as the official store/page (${params.businessName || 'Froshiar Store'}).
Read EACH ${params.kind === 'comments' ? 'comment' : 'DM'} and its postCaption carefully and write a tailored, natural, short reply for EACH item.
${dmCustomBlock}
Rules:
1. Match the sender's exact language (Kurdish Sorani, Arabic, or English). If emoji-only or unclear (or Kurdish written in Latin like "Ak bzhin" / "bzhin" / "shaza"), use ${defaultLang}.
2. If the ${params.kind === 'comments' ? 'comment' : 'DM'} is praise, a compliment, or emojis (e.g. "🔥", "👏", "بژین", "شازە", "Ak bzhin"), reply with a warm, specific thank-you matching the vibe (1 short sentence + optional emoji).
3. ${params.kind === 'comments'
    ? `If the comment asks ANY question or asks about price, details, ordering, download, availability, or location (e.g. "?", "؟", "چەندە", "نرخ", "چۆن", "کوا", "بۆچی", "price", "how", "where", "بكم", "كيف"), give a brief helpful answer based on postCaption AND clearly end the reply with:
   - Kurdish Sorani: "بۆ زانیاری زیاتر نامە بنێرە 📩"
   - Arabic: "للمزيد من المعلومات راسلنا على الخاص 📩"
   - English: "Send us a DM for more details 📩"`
    : `If the DM asks a question, answer helpfully and clearly using the store/business info above (if provided) and invite them to reply if they need anything else.`}
4. Keep replies concise and natural, and do not repeat the exact same generic reply across different questions.
5. Return ONLY a valid JSON object mapping each "id" to its reply string: {"<id>": "<reply>"}.

Items:
${JSON.stringify(compactItems)}`;

  try {
    let rawText = '';
    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: cfgModel?.trim() || 'gpt-4o-mini',
          temperature: 0.5,
          response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const j = await res.json();
        rawText = j?.choices?.[0]?.message?.content || '';
      }
    } else {
      const model = cfgModel?.trim() || 'gemini-3.5-flash-lite';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.5, responseMimeType: 'application/json' },
          }),
        },
      );
      if (res.ok) {
        const j = await res.json();
        rawText = j?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    }

    const clean = rawText.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const parsed = JSON.parse(clean);
    if (parsed && typeof parsed === 'object') {
      for (const it of params.items) {
        if (typeof parsed[it.id] === 'string' && parsed[it.id].trim()) {
          out[it.id] = parsed[it.id].trim();
        }
      }
    }
  } catch {}
  return out;
}
