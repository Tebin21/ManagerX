import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

import { AppHeader } from '@/components/common/AppHeader';
import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useBotStore } from '@/store/botStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { useBusinessStore } from '@/store/businessStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { applyDmTemplateVariables, generateBatchRepliesAsync } from '@/lib/bot/botAiEngine';
import { fetchLiveConversationsForActivePages, LiveDmItem, sendLiveDmReply } from '@/lib/bot/botSocialClient';

const DEFAULT_GREETING_KU = 'سڵاو {name} گیان 🌸\nسوپاس بۆ پەیامەکەت!';
const DEFAULT_GREETING_AR = 'مرحباً {name} 🌸\nشكراً لتواصلك معنا!';
const DEFAULT_GREETING_EN = 'Hello {name} 🌸\nThanks for messaging us!';

export default function BotAutoReplyMessagesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const { rules, updateRules, connections } = useBotStore();
  const { settings } = useSponsorStore();
  const businessName = useBusinessStore((s) => s.name || '');

  const defaultGreeting = isAr
    ? DEFAULT_GREETING_AR
    : isKu
    ? DEFAULT_GREETING_KU
    : DEFAULT_GREETING_EN;

  const [enabled, setEnabled] = useState<boolean>(rules.autoReplyMessages ?? true);
  const [includeName, setIncludeName] = useState<boolean>(rules.dmIncludeSenderName ?? true);
  const [replyMode, setReplyMode] = useState<'ai_plus_greeting' | 'greeting_only'>(
    rules.dmAutoReplyMode || 'ai_plus_greeting',
  );
  const [greeting, setGreeting] = useState<string>(
    rules.dmGreetingTemplate?.trim() ? rules.dmGreetingTemplate : defaultGreeting,
  );
  const [businessInfo, setBusinessInfo] = useState<string>(rules.dmBusinessInfo || '');
  const [runningNow, setRunningNow] = useState(false);
  const [runStatus, setRunStatus] = useState('');
  const [liveDms, setLiveDms] = useState<LiveDmItem[]>([]);
  const [loadingDms, setLoadingDms] = useState(false);
  const [dmsError, setDmsError] = useState('');
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const activeIgPages = useMemo(
    () => (connections?.instagram?.pages || []).filter((p) => p.active && p.igAccount?.id),
    [connections?.instagram?.pages],
  );
  const activeFbPages = useMemo(
    () => (connections?.facebook?.pages || []).filter((p) => p.active),
    [connections?.facebook?.pages],
  );
  const totalActivePages = activeIgPages.length + activeFbPages.length;

  const loadIncomingDms = async () => {
    if (totalActivePages === 0) {
      setLiveDms([]);
      setDmsError('');
      return;
    }
    setLoadingDms(true);
    setDmsError('');
    try {
      const errs: string[] = [];
      const list = await fetchLiveConversationsForActivePages({
        igPages: activeIgPages,
        fbPages: activeFbPages,
        onError: (e) => errs.push(e),
      });
      setLiveDms(list);
      if (errs.length > 0 && list.length === 0) {
        setDmsError(errs[0]);
      }
    } catch (e: unknown) {
      setDmsError(e instanceof Error ? e.message : 'Failed to load messages');
    } finally {
      setLoadingDms(false);
    }
  };

  useEffect(() => {
    loadIncomingDms();
  }, [totalActivePages]);

  const formatDmTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const diffMin = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = d.toLocaleDateString([], { month: '2-digit', day: '2-digit' });
    if (diffMin < 1) return isKu ? `ئێستا (${timeStr})` : `Just now (${timeStr})`;
    if (diffMin < 60) return isKu ? `${diffMin} خولەک پێش ئێستا (${timeStr})` : `${diffMin}m ago (${timeStr})`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return isKu ? `${diffHr} کاتژمێر پێش ئێستا (${timeStr})` : `${diffHr}h ago (${timeStr})`;
    return `${dateStr} • ${timeStr}`;
  };

  const handleReplySingleDm = async (dm: LiveDmItem) => {
    if (!dm.participantId) return;
    setReplyingId(dm.conversationId);
    try {
      const baseGreeting = applyDmTemplateVariables(greeting.trim() || defaultGreeting, dm.participantName, dm.pageName);
      const fallbackText = businessInfo.trim() ? `${baseGreeting}\n\n${businessInfo.trim()}` : baseGreeting;
      let replyText = fallbackText;
      if (replyMode === 'ai_plus_greeting') {
        const drafts = await generateBatchRepliesAsync({
          items: [
            {
              id: dm.conversationId,
              sender: dm.participantName,
              text: dm.lastMessage || '[Message]',
              pageName: dm.pageName,
            },
          ],
          kind: 'dms',
          lang: isAr ? 'ar' : lang === 'en' ? 'en' : 'ku',
          aiProvider: settings.aiProvider,
          aiApiKey: settings.aiApiKey,
          aiModel: settings.aiModel,
          businessName: businessName || undefined,
          dmGreetingTemplate: greeting.trim() || defaultGreeting,
          dmBusinessInfo: businessInfo.trim(),
          dmIncludeSenderName: includeName,
        });
        replyText = drafts[dm.conversationId] || fallbackText;
      }
      const res = await sendLiveDmReply({
        pageId: dm.pageId,
        igUserId: dm.igUserId,
        recipientId: dm.participantId,
        message: replyText,
        accessToken: dm.accessToken,
        platform: dm.platform,
      });
      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setLiveDms((prev) =>
          prev.map((x) =>
            x.conversationId === dm.conversationId ? { ...x, isUnreplied: false, unreadCount: 0 } : x,
          ),
        );
        Alert.alert(
          isKu ? 'نێردرا' : 'Sent',
          isKu ? `وەڵام بۆ ${dm.participantName} نێردرا.` : `Reply sent to ${dm.participantName}.`,
        );
      } else {
        const is24hErr = Boolean(res.error && /outside of allowed window|\(#10\)/i.test(res.error));
        const isActuallyRecent =
          Boolean(dm.updatedAt) && Date.now() - new Date(dm.updatedAt).getTime() < 24 * 3600 * 1000;
        Alert.alert(
          isKu ? 'نەنێردرا' : 'Failed',
          is24hErr
            ? isActuallyRecent
              ? isKu
                ? 'نامەکە نوێیە، بەڵام Meta ڕێگەی پێنەدا (کۆد #10).\n\nلە ئینستاگرامی پەیجەکەت بڕۆ بۆ:\nSettings → Messages and story replies → Message controls → Connected tools\nو «Allow access to messages» چالاک بکە، و دڵنیابە نامەکە لە Message Requests قبوڵ کراوە.'
                : 'Message is recent, but Meta blocked sending (#10). Enable "Allow access to messages" under Instagram Connected Tools and accept any pending Message Request.'
              : isKu
              ? 'ئەم نامەیە زیاتر لە ٢٤ کاتژمێری بەسەردا تێپەڕیوە. بە پێی یاسای Meta تەنها نامە نوێیەکانی ٢٤ کاتژمێری ڕابردوو دەتوانرێت وەڵام بدرێنەوە.'
              : res.error
            : res.error || (isKu ? 'نەتوانرا بنێردرێت' : 'Could not send reply'),
        );
      }
    } finally {
      setReplyingId(null);
    }
  };
  const primaryPageName =
    activeIgPages[0]?.igAccount?.username
      ? `@${activeIgPages[0].igAccount.username}`
      : activeFbPages[0]?.name || businessName || 'Froshiar';

  const onPrimaryText =
    colors.primary.toLowerCase() === '#d4af37' || colors.primary.toLowerCase() === '#f59e0b'
      ? '#0F172A'
      : '#FFFFFF';

  const sampleCustomerName = isAr ? 'أحمد' : isKu ? 'ئەحمەد' : 'Ahmed';
  const renderedPreview = useMemo(() => {
    const base = greeting.trim() || defaultGreeting;
    const withVars = applyDmTemplateVariables(base, sampleCustomerName, primaryPageName);
    const infoTrim = businessInfo.trim();
    if (!infoTrim) return withVars;
    return `${withVars}\n\n${infoTrim}`;
  }, [greeting, defaultGreeting, sampleCustomerName, primaryPageName, businessInfo]);

  const appendToken = (token: string) => {
    Haptics.selectionAsync().catch(() => {});
    setGreeting((prev) => {
      if (!prev.trim()) return token;
      const sep = prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' ';
      return `${prev}${sep}${token}`;
    });
  };

  const appendInfoSnippet = (snippet: string) => {
    Haptics.selectionAsync().catch(() => {});
    setBusinessInfo((prev) => {
      if (!prev.trim()) return snippet;
      return `${prev.trim()}\n${snippet}`;
    });
  };

  const handleSave = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    updateRules({
      autoReplyMessages: enabled,
      dmIncludeSenderName: includeName,
      dmAutoReplyMode: replyMode,
      dmGreetingTemplate: greeting.trim() || defaultGreeting,
      dmBusinessInfo: businessInfo.trim(),
    });
    Alert.alert(
      isAr ? 'تم الحفظ' : isKu ? 'پاشەکەوت کرا' : 'Saved',
      isAr
        ? 'تم حفظ إعدادات الرد التلقائي على الرسائل بنجاح.'
        : isKu
        ? 'ڕێکخستنی وەڵامدانەوەی ئۆتۆماتیکی نامەکان بە سەرکەوتوویی پاشەکەوت کرا.'
        : 'Auto-reply message settings saved successfully.',
    );
  };

  const handleRunAutoReplyNow = async () => {
    updateRules({
      autoReplyMessages: enabled,
      dmIncludeSenderName: includeName,
      dmAutoReplyMode: replyMode,
      dmGreetingTemplate: greeting.trim() || defaultGreeting,
      dmBusinessInfo: businessInfo.trim(),
    });

    if (totalActivePages === 0) {
      Alert.alert(
        isKu ? 'ئەکاونت نەبەستراوەتەوە' : 'No Active Pages',
        isKu
          ? 'سەرەتا پەیجەکانت لە «بەستنەوەی ئەکاونتەکان» ببەستەرەوە و چالاکیان بکە.'
          : 'Please connect and activate your Instagram or Facebook pages first.',
        [
          { text: isKu ? 'باشە' : 'OK' },
          {
            text: isKu ? 'بەستنەوەی ئەکاونتەکان' : 'Connect Accounts',
            onPress: () => router.push('/(app)/bot/accounts' as never),
          },
        ],
      );
      return;
    }

    setRunningNow(true);
    setRunStatus(isKu ? 'هێنانی نامە نوێیەکان...' : 'Fetching unread DMs...');
    try {
      const fetchErrors: string[] = [];
      const dms = await fetchLiveConversationsForActivePages({
        igPages: activeIgPages,
        fbPages: activeFbPages,
        onError: (err) => fetchErrors.push(err),
      });
      const targets = dms.filter((d) => d.isUnreplied && Boolean(d.participantId)).slice(0, 20);
      if (targets.length === 0) {
        if (fetchErrors.length > 0) {
          Alert.alert(
            isKu ? 'هەڵە لە هێنانی نامەکان' : 'Failed to Fetch DMs',
            fetchErrors[0],
          );
          return;
        }
        Alert.alert(
          isKu ? 'هەموو نامەکان وەڵام دراونەتەوە' : 'All Caught Up',
          dms.length > 0
            ? isKu
              ? `${dms.length} گفتوگۆ پشکنرا، هەموویان پێشتر وەڵام دراونەتەوە.`
              : `Checked ${dms.length} conversations; all are already replied.`
            : isKu
            ? 'لە ئێستادا هیچ نامەیەکی نوێ لە ئینستاگرام/فەیسبووک نەدۆزرایەوە.'
            : 'No conversations found on Instagram/Facebook right now.',
        );
        return;
      }

      let drafts: Record<string, string> = {};
      if (replyMode === 'ai_plus_greeting') {
        setRunStatus(isKu ? `ئامادەکردنی وەڵام بە AI (${targets.length})...` : `Drafting AI replies (${targets.length})...`);
        drafts = await generateBatchRepliesAsync({
          items: targets.map((d) => ({
            id: d.conversationId,
            sender: d.participantName,
            text: d.lastMessage,
            pageName: d.pageName,
          })),
          kind: 'dms',
          lang: isAr ? 'ar' : lang === 'en' ? 'en' : 'ku',
          aiProvider: settings.aiProvider,
          aiApiKey: settings.aiApiKey,
          aiModel: settings.aiModel,
          businessName: businessName || undefined,
          dmGreetingTemplate: greeting.trim() || defaultGreeting,
          dmBusinessInfo: businessInfo.trim(),
          dmIncludeSenderName: includeName,
        });
      }

      let sent = 0;
      let lastErr = '';
      for (let i = 0; i < targets.length; i++) {
        const dm = targets[i];
        setRunStatus(`${i + 1}/${targets.length}`);
        const fallbackText = (() => {
          const g = applyDmTemplateVariables(greeting.trim() || defaultGreeting, dm.participantName, dm.pageName);
          return businessInfo.trim() ? `${g}\n\n${businessInfo.trim()}` : g;
        })();
        const replyText =
          replyMode === 'ai_plus_greeting'
            ? drafts[dm.conversationId] || fallbackText
            : fallbackText;

        if (!dm.participantId) continue;
        const res = await sendLiveDmReply({
          pageId: dm.pageId,
          igUserId: dm.igUserId,
          recipientId: dm.participantId,
          message: replyText,
          accessToken: dm.accessToken,
          platform: dm.platform,
        });
        if (res.ok) {
          sent += 1;
        } else if (res.error) {
          lastErr = res.error;
        }
      }

      Haptics.notificationAsync(
        sent > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
      ).catch(() => {});

      const is24hErr = Boolean(lastErr && /outside of allowed window|\(#10\)/i.test(lastErr));
      Alert.alert(
        isKu ? 'ئەنجامی وەڵامدانەوە' : 'Auto-Reply Result',
        sent > 0
          ? isKu
            ? `بە سەرکەوتوویی وەڵامی ${sent} لە ${targets.length} نامە درایەوە.${lastErr ? `\n(${lastErr})` : ''}`
            : `Successfully replied to ${sent} of ${targets.length} DMs.${lastErr ? `\n(${lastErr})` : ''}`
          : is24hErr
          ? isKu
            ? 'ئەم نامانە زیاتر لە ٢٤ کاتژمێریان بەسەردا تێپەڕیوە. بە پێی یاسای Meta، تەنها دەتوانرێت وەڵامی نامە نوێیەکان بدرێتەوە کە لە ماوەی ٢٤ کاتژمێری ڕابردوودا هاتوون.\n\nتێبینی: ئەگەر هەر ئێستا نامەت ناردووە لە ئەکاونتێکی ترەوە، دڵنیابە نامەکە لە Message Requests نییە و ئەکاونتەکەش وەک Tester زیادکراوە ئەگەر ئەپی Meta لە Development Mode بێت.'
            : 'These messages are older than 24 hours. Meta only allows automated replies within 24 hours of the customer’s last message.'
          : lastErr || (isKu ? 'نەتوانرا نامەکان بنێردرێن' : 'Could not send DMs'),
      );
    } catch (e: unknown) {
      Alert.alert(
        isKu ? 'هەڵە' : 'Error',
        e instanceof Error ? e.message : isKu ? 'هەڵەیەک ڕوویدا' : 'Something went wrong',
      );
    } finally {
      setRunningNow(false);
      setRunStatus('');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الرد التلقائي للرسائل' : isKu ? 'وەڵامدانەوەی نامەکان' : 'Auto-Reply Messages'}
        showBack
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
            isTablet && contentContainerStyle,
          ]}
        >
          {/* 1. Master Toggle & Connected Pages */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.white,
                borderColor: colors.gray200,
              },
            ]}
          >
            <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ flex: 1, flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
                <View style={[styles.iconBox, { backgroundColor: '#0EA5E918' }]}>
                  <Ionicons name="chatbubbles" size={22} color="#0EA5E9" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.cardTitle,
                      { color: colors.black, textAlign },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                    ]}
                  >
                    {isAr
                      ? 'تفعيل الرد التلقائي للرسائل'
                      : isKu
                      ? 'وەڵامدانەوەی ئۆتۆماتیکی نامەکان'
                      : 'Auto-Reply to Incoming DMs'}
                  </Text>
                  <Text
                    style={[
                      styles.cardSub,
                      { color: colors.gray500, textAlign },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                    ]}
                  >
                    {totalActivePages > 0
                      ? isKu
                        ? `${totalActivePages} پەیجی چالاک بەستراوەتەوە`
                        : `${totalActivePages} active pages connected`
                      : isKu
                      ? 'هیچ پەیجێک چالاک نییە — کلیک بکە بۆ بەستنەوە'
                      : 'No active pages connected'}
                  </Text>
                </View>
              </View>
              <Switch
                value={enabled}
                onValueChange={(v) => {
                  Haptics.selectionAsync().catch(() => {});
                  setEnabled(v);
                }}
                trackColor={{ false: colors.gray300, true: '#10B981' }}
                thumbColor="#FFFFFF"
              />
            </View>

            {/* Reply Mode Pills */}
            <View style={[styles.modeRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setReplyMode('ai_plus_greeting');
                }}
                style={[
                  styles.modePill,
                  {
                    backgroundColor:
                      replyMode === 'ai_plus_greeting'
                        ? colors.primary
                        : isDark
                        ? '#0F172A'
                        : '#F1F5F9',
                    borderColor:
                      replyMode === 'ai_plus_greeting' ? colors.primary : colors.gray200,
                  },
                ]}
              >
                <Ionicons
                  name="sparkles"
                  size={15}
                  color={replyMode === 'ai_plus_greeting' ? onPrimaryText : colors.gray500}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.modePillText,
                    {
                      color: replyMode === 'ai_plus_greeting' ? onPrimaryText : colors.black,
                    },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {isKu ? 'AI + زانیارییەکانم' : 'AI + My Info'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setReplyMode('greeting_only');
                }}
                style={[
                  styles.modePill,
                  {
                    backgroundColor:
                      replyMode === 'greeting_only'
                        ? colors.primary
                        : isDark
                        ? '#0F172A'
                        : '#F1F5F9',
                    borderColor: replyMode === 'greeting_only' ? colors.primary : colors.gray200,
                  },
                ]}
              >
                <Ionicons
                  name="document-text-outline"
                  size={15}
                  color={replyMode === 'greeting_only' ? onPrimaryText : colors.gray500}
                />
                <Text
                  numberOfLines={1}
                  style={[
                    styles.modePillText,
                    {
                      color: replyMode === 'greeting_only' ? onPrimaryText : colors.black,
                    },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {isKu ? 'دەقی جێگیر (بێ AI)' : 'Fixed Template'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Opening Greeting Customization */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.white,
                borderColor: colors.gray200,
              },
            ]}
          >
            <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="person-circle-outline" size={20} color={colors.primary} />
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'ماذا يقول في البداية؟' : isKu ? 'سەرەتا چی بڵێت؟ (ناوی کەسەکە)' : 'Opening Greeting'}
              </Text>
            </View>

            <Text
              style={[
                styles.helperText,
                { color: colors.gray500, textAlign },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT },
              ]}
            >
              {isKu
                ? 'دەتوانی بە دڵی خۆت دەستکاری بکەیت. بە دانانی {name}، بۆتەکە خۆکارانە ناوی ئەو کەسە دەنووسێت کە نامەی ناردووە.'
                : 'Customize how the bot greets senders. Use {name} to automatically insert the sender’s name.'}
            </Text>

            <TextInput
              value={greeting}
              onChangeText={setGreeting}
              multiline
              placeholder={defaultGreeting}
              placeholderTextColor={colors.gray400}
              style={[
                styles.textArea,
                {
                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                  borderColor: colors.gray200,
                  color: colors.black,
                  textAlign,
                  minHeight: 84,
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT },
              ]}
            />

            <View style={[styles.chipsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => appendToken('{name}')}
                style={[styles.varChip, { backgroundColor: `${colors.primary}18`, borderColor: `${colors.primary}55` }]}
              >
                <Ionicons name="add-circle-outline" size={14} color={colors.primary} />
                <Text style={[styles.varChipText, { color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'ناوی کەسەکە {name}' : 'Sender Name {name}'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => appendToken('{page}')}
                style={[styles.varChip, { backgroundColor: '#0EA5E918', borderColor: '#0EA5E955' }]}
              >
                <Ionicons name="add-circle-outline" size={14} color="#0EA5E9" />
                <Text style={[styles.varChipText, { color: '#0EA5E9' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'ناوی پەیج {page}' : 'Page Name {page}'}
                </Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.inlineSwitchRow,
                {
                  borderTopColor: colors.gray200,
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                },
              ]}
            >
              <Text
                style={[
                  { flex: 1, fontSize: 13, fontWeight: '600', color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {isKu ? 'ناوی کەسەکە لە سەرەتای وەڵامەکە بنووسێت' : 'Include sender name at the start'}
              </Text>
              <Switch
                value={includeName}
                onValueChange={(v) => {
                  Haptics.selectionAsync().catch(() => {});
                  setIncludeName(v);
                }}
                trackColor={{ false: colors.gray300, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>

          {/* 3. Custom Business Info Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.white,
                borderColor: colors.gray200,
              },
            ]}
          >
            <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="information-circle-outline" size={20} color="#10B981" />
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'معلومات المتجر والردود' : isKu ? 'زانیارییەکان بە دڵی خۆت دابنێ' : 'Custom Store Info & Details'}
              </Text>
            </View>

            <Text
              style={[
                styles.helperText,
                { color: colors.gray500, textAlign },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT },
              ]}
            >
              {isKu
                ? 'هەر زانیارییەک لێرە بنووسیت (نرخ، ناونیشان، ژمارەی مۆبایل، گەیاندن، کاتی کارکردن)، بۆتەکە بە تەواوی لەسەر ئەوە وەڵامی کڕیارەکان دەداتەوە.'
                : 'Add prices, location, phone, delivery details, or any instructions. The bot will use this to answer customer DMs.'}
            </Text>

            <TextInput
              value={businessInfo}
              onChangeText={setBusinessInfo}
              multiline
              placeholder={
                isKu
                  ? 'نموونە:\n• ناونیشان: هەولێر - شەقامی ١٠٠ مەتری\n• گەیاندن بۆ هەموو شارەکان هەیە (٥,٠٠٠ دینار)\n• ژمارەی پەیوەندی: 0750xxxxxxx'
                  : 'Example:\n• Address: Erbil\n• Delivery available across all cities\n• Phone: 0750xxxxxxx'
              }
              placeholderTextColor={colors.gray400}
              style={[
                styles.textArea,
                {
                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                  borderColor: colors.gray200,
                  color: colors.black,
                  textAlign,
                  minHeight: 120,
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT },
              ]}
            />

            <View style={[styles.chipsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => appendInfoSnippet(isKu ? '📍 ناونیشان: ' : '📍 Address: ')}
                style={[styles.varChip, { backgroundColor: '#10B98118', borderColor: '#10B98155' }]}
              >
                <Ionicons name="location-outline" size={14} color="#10B981" />
                <Text style={[styles.varChipText, { color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? '+ ناونیشان' : '+ Address'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => appendInfoSnippet(isKu ? '🚚 گەیاندن: هەیە بۆ هەموو شارەکان' : '🚚 Delivery: Available')}
                style={[styles.varChip, { backgroundColor: '#9333EA18', borderColor: '#9333EA55' }]}
              >
                <Ionicons name="bicycle-outline" size={14} color="#9333EA" />
                <Text style={[styles.varChipText, { color: '#9333EA' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? '+ گەیاندن' : '+ Delivery'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => appendInfoSnippet(isKu ? '📞 ژمارەی پەیوەندی: ' : '📞 Phone: ')}
                style={[styles.varChip, { backgroundColor: '#F59E0B18', borderColor: '#F59E0B55' }]}
              >
                <Ionicons name="call-outline" size={14} color="#F59E0B" />
                <Text style={[styles.varChipText, { color: '#F59E0B' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? '+ ژمارەی مۆبایل' : '+ Phone'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 4. Live Preview Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.white,
                borderColor: colors.gray200,
              },
            ]}
          >
            <View style={[styles.sectionHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Ionicons name="eye-outline" size={20} color="#9333EA" />
              <Text
                style={[
                  styles.sectionTitle,
                  { color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isKu ? 'پێشبینینی وەڵام بۆ کڕیار' : 'Live Reply Preview'}
              </Text>
            </View>

            <View
              style={[
                styles.previewBox,
                {
                  backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                  borderColor: colors.gray200,
                },
              ]}
            >
              <View style={[styles.previewCustomerBubble, { alignSelf: isRTL ? 'flex-start' : 'flex-end', backgroundColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
                <Text style={[{ fontSize: 12.5, color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {sampleCustomerName}: {isKu ? 'سڵاو، نرخ و زانیاریم دەوێت؟' : 'Hi, can I get price and details?'}
                </Text>
              </View>

              <View
                style={[
                  styles.previewBotBubble,
                  {
                    alignSelf: isRTL ? 'flex-end' : 'flex-start',
                    backgroundColor: `${colors.primary}18`,
                    borderColor: `${colors.primary}44`,
                  },
                ]}
              >
                <Text style={[{ fontSize: 13, lineHeight: 20, color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {renderedPreview}
                </Text>
              </View>
            </View>
          </View>

          {/* 5. Live Incoming DMs List */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.white,
                borderColor: colors.gray200,
              },
            ]}
          >
            <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Ionicons name="mail-unread-outline" size={20} color="#0EA5E9" />
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: colors.black, textAlign },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {isKu ? `نامە هاتووەکان (${liveDms.length})` : `Incoming Messages (${liveDms.length})`}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={loadIncomingDms}
                disabled={loadingDms}
                style={[
                  styles.varChip,
                  {
                    backgroundColor: '#0EA5E918',
                    borderColor: '#0EA5E955',
                  },
                ]}
              >
                {loadingDms ? (
                  <ActivityIndicator size="small" color="#0EA5E9" />
                ) : (
                  <Ionicons name="refresh" size={14} color="#0EA5E9" />
                )}
                <Text style={[styles.varChipText, { color: '#0EA5E9' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'نوێکردنەوە' : 'Refresh'}
                </Text>
              </TouchableOpacity>
            </View>

            {dmsError ? (
              <Text style={[{ fontSize: 12.5, color: '#EF4444', textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {dmsError}
              </Text>
            ) : loadingDms && liveDms.length === 0 ? (
              <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : liveDms.length === 0 ? (
              <Text style={[{ fontSize: 12.5, color: colors.gray500, textAlign, paddingVertical: 8 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {totalActivePages === 0
                  ? isKu
                    ? 'هیچ پەیجێک چالاک نییە. سەرەتا لە «بەستنەوەی ئەکاونتەکان» پەیجەکەت ببەستەرەوە.'
                    : 'No active pages connected.'
                  : isKu
                  ? 'لە ئێستادا هیچ نامەیەک لە پەیجە چالاکەکان نەدۆزرایەوە.'
                  : 'No messages found yet.'}
              </Text>
            ) : (
              <View style={{ gap: 10 }}>
                {liveDms.map((dm) => {
                  const busyThis = replyingId === dm.conversationId;
                  return (
                    <View
                      key={dm.conversationId}
                      style={{
                        borderWidth: 1,
                        borderColor: dm.isUnreplied ? '#F59E0B55' : colors.gray200,
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderRadius: 14,
                        padding: 12,
                        gap: 8,
                      }}
                    >
                      <View style={[styles.rowBetween, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
                          <Text style={[{ fontSize: 13.5, fontWeight: '800', color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {dm.participantName}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.gray500 }}>
                            {dm.platform === 'instagram' ? 'Instagram' : 'Facebook'} • {dm.pageName}
                            {dm.updatedAt ? ` • ${formatDmTime(dm.updatedAt)}` : ''}
                          </Text>
                        </View>
                        <View
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 4,
                            borderRadius: 999,
                            backgroundColor: dm.isUnreplied ? '#F59E0B20' : '#10B98120',
                          }}
                        >
                          <Text
                            style={[
                              {
                                fontSize: 11,
                                fontWeight: '700',
                                color: dm.isUnreplied ? '#F59E0B' : '#10B981',
                              },
                              isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                            ]}
                          >
                            {dm.isUnreplied
                              ? isKu
                                ? 'وەڵام نەدراوەتەوە'
                                : 'Unreplied'
                              : isKu
                              ? 'وەڵام دراوەتەوە ✓'
                              : 'Replied ✓'}
                          </Text>
                        </View>
                      </View>

                      <Text style={[{ fontSize: 13, color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        {dm.lastMessage || (isKu ? '[وێنە / فایلی میدیا]' : '[Media message]')}
                      </Text>

                      {dm.isUnreplied && Boolean(dm.participantId) && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          disabled={busyThis}
                          onPress={() => handleReplySingleDm(dm)}
                          style={{
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            paddingVertical: 8,
                            borderRadius: 10,
                            backgroundColor: colors.primary,
                            opacity: busyThis ? 0.7 : 1,
                          }}
                        >
                          {busyThis ? (
                            <ActivityIndicator size="small" color={onPrimaryText} />
                          ) : (
                            <Ionicons name="paper-plane" size={14} color={onPrimaryText} />
                          )}
                          <Text style={[{ fontSize: 12.5, fontWeight: '800', color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {isKu ? 'وەڵامدانەوە ئێستا' : 'Reply Now'}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* 6. Save & Run Now Buttons */}
          <View style={styles.actionsWrap}>
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={handleSave}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="checkmark-circle" size={20} color={onPrimaryText} />
              <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'پاشەکەوتکردنی ڕێکخستنەکان' : 'Save Settings'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.88}
              disabled={runningNow}
              onPress={handleRunAutoReplyNow}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: '#10B981',
                  opacity: runningNow ? 0.75 : 1,
                },
              ]}
            >
              {runningNow ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="paper-plane" size={18} color="#FFFFFF" />
              )}
              <Text style={[styles.secondaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {runningNow
                  ? runStatus || (isKu ? 'لە جێبەجێکردندایە...' : 'Running...')
                  : isKu
                  ? 'پشکنین و وەڵامدانەوەی نامە نوێیەکان ئێستا'
                  : 'Check & Auto-Reply Unread DMs Now'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { padding: 16, gap: 14 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 15.5, fontWeight: '800' },
  cardSub: { fontSize: 12, marginTop: 2 },
  modeRow: {
    gap: 10,
    marginTop: 4,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  modePillText: { fontSize: 12.5, fontWeight: '700' },
  sectionHeader: {
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', flex: 1 },
  helperText: { fontSize: 12.5, lineHeight: 19 },
  textArea: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    lineHeight: 20,
    textAlignVertical: 'top',
  },
  chipsRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  varChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  varChipText: { fontSize: 12, fontWeight: '700' },
  inlineSwitchRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  previewCustomerBubble: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    maxWidth: '88%',
  },
  previewBotBubble: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    maxWidth: '94%',
  },
  actionsWrap: {
    gap: 10,
    marginTop: 2,
  },
  primaryBtn: {
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    height: 50,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
});
