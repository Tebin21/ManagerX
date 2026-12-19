import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useBotStore } from '@/store/botStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { useLanguageStore } from '@/store/languageStore';
import { useBusinessStore } from '@/store/businessStore';
import { applyDmTemplateVariables, generateBatchRepliesAsync } from './botAiEngine';
import { fetchLiveConversationsForActivePages, sendLiveDmReply } from './botSocialClient';

const POLL_INTERVAL_MS = 12_000;

export function useBotDmAutoReplyWatcher() {
  const rules = useBotStore((s) => s.rules);
  const connections = useBotStore((s) => s.connections);
  const settings = useSponsorStore((s) => s.settings);
  const lang = useLanguageStore((s) => s.language);
  const businessName = useBusinessStore((s) => s.name || '');

  const busyRef = useRef(false);
  const repliedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!rules.autoReplyMessages) return;

    const igPages = (connections?.instagram?.pages || []).filter((p) => p.active && p.igAccount?.id);
    const fbPages = (connections?.facebook?.pages || []).filter((p) => p.active);
    if (igPages.length === 0 && fbPages.length === 0) return;

    let cancelled = false;

    const runCycle = async () => {
      if (cancelled || busyRef.current) return;
      busyRef.current = true;
      try {
        const errs: string[] = [];
        const dms = await fetchLiveConversationsForActivePages({
          igPages,
          fbPages,
          onError: (e) => errs.push(e),
        });
        if (errs.length > 0) {
          console.log('[BotAutoReplyDM] fetch errors:', errs.join(' | '));
        }
        if (cancelled) return;

        const nowMs = Date.now();
        const targets = dms.filter((d) => {
          if (!d.isUnreplied || !d.participantId) return false;
          if (d.updatedAt && nowMs - new Date(d.updatedAt).getTime() > 24 * 3600 * 1000) {
            return false;
          }
          const dedupeKey = `${d.conversationId}:${d.lastMessageId || d.lastMessage || d.updatedAt}`;
          return !repliedKeysRef.current.has(dedupeKey);
        }).slice(0, 10);

        console.log(`[BotAutoReplyDM] fetched=${dms.length} unrepliedTargets=${targets.length}`);
        if (targets.length === 0) return;

        const greetingTpl =
          rules.dmGreetingTemplate?.trim() ||
          (lang === 'ar'
            ? 'مرحباً {name} 🌸\nشكراً لتواصلك معنا!'
            : lang === 'en'
            ? 'Hello {name} 🌸\nThanks for messaging us!'
            : 'سڵاو {name} گیان 🌸\nسوپاس بۆ پەیامەکەت!');
        const infoText = (rules.dmBusinessInfo || '').trim();
        const mode = rules.dmAutoReplyMode || 'ai_plus_greeting';

        let drafts: Record<string, string> = {};
        if (mode === 'ai_plus_greeting') {
          drafts = await generateBatchRepliesAsync({
            items: targets.map((d) => ({
              id: d.conversationId,
              sender: d.participantName,
              text: d.lastMessage,
              pageName: d.pageName,
            })),
            kind: 'dms',
            lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
            aiProvider: settings.aiProvider,
            aiApiKey: settings.aiApiKey,
            aiModel: settings.aiModel,
            businessName: businessName || undefined,
            dmGreetingTemplate: greetingTpl,
            dmBusinessInfo: infoText,
            dmIncludeSenderName: rules.dmIncludeSenderName,
          });
        }

        if (cancelled) return;

        for (const dm of targets) {
          if (cancelled || !dm.participantId) break;
          const dedupeKey = `${dm.conversationId}:${dm.lastMessageId || dm.lastMessage || dm.updatedAt}`;
          const baseGreeting = applyDmTemplateVariables(greetingTpl, dm.participantName, dm.pageName);
          const fallbackReply = infoText ? `${baseGreeting}\n\n${infoText}` : baseGreeting;
          const replyText = mode === 'ai_plus_greeting' ? drafts[dm.conversationId] || fallbackReply : fallbackReply;

          const res = await sendLiveDmReply({
            pageId: dm.pageId,
            igUserId: dm.igUserId,
            recipientId: dm.participantId,
            message: replyText,
            accessToken: dm.accessToken,
            platform: dm.platform,
          });
          console.log('[BotAutoReplyDM] sent to', dm.participantName, 'ok=', res.ok, res.error || '');
          if (res.ok || (res.error && /outside of allowed window|\(#10\)/i.test(res.error))) {
            repliedKeysRef.current.add(dedupeKey);
          }
        }
      } catch {
        // Silent background watcher
      } finally {
        busyRef.current = false;
      }
    };

    const initialTimer = setTimeout(runCycle, 1500);
    const interval = setInterval(runCycle, POLL_INTERVAL_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') runCycle();
    });

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(interval);
      sub.remove();
    };
  }, [
    rules.autoReplyMessages,
    rules.dmAutoReplyMode,
    rules.dmGreetingTemplate,
    rules.dmBusinessInfo,
    rules.dmIncludeSenderName,
    connections,
    settings.aiProvider,
    settings.aiApiKey,
    settings.aiModel,
    lang,
    businessName,
  ]);
}
