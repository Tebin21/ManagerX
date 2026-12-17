import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Image,
  Animated,
  Dimensions,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { TopUpModal } from '@/components/sponsor/TopUpModal';
import { getCityLabel } from '@/components/sponsor/CityPickerModal';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import {
  chatWithSponsorAiAsync,
  clearUserAiChats,
  loadUserAiChats,
  saveUserAiChats,
  type AiCampaignPlan,
  type AiChatMessage,
  type AiChatSession,
} from '@/lib/sponsor/aiCampaignEngine';
import {
  calculateSponsorFee,
  getSponsorFeePercent,
  submitSponsorCampaign,
} from '@/lib/sponsor/sponsorService';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

export default function SponsorAiAssistantScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const businessName = useBusinessStore((s) => s.name);
  const {
    settings,
    wallet,
    initForUser,
    setDraftTargetCities,
    setDraftCityRadii,
    setDraftAiCampaign,
  } = useSponsorStore();

  useEffect(() => {
    initForUser(user?.email);
  }, [user?.email, initForUser]);

  const initialMessage: AiChatMessage = useMemo(
    () => ({
      id: 'welcome',
      role: 'assistant',
      text: isAr
        ? 'مرحباً! أخبرني عن مشروعك أو أرسل صورة أو رسالة صوتية، وسأساعدك في إنشاء أفضل حملة إعلانية.'
        : isKu
        ? 'سڵاو! باسی کارەکەت بکە یان وێنە و دەنگم بۆ بنێرە، با پێکەوە باشترین سپۆنسەر دروست بکەین.'
        : 'Hi! Tell me about your business or send a photo/voice note, and I will help you build the best ad campaign.',
      plan: null,
    }),
    [isAr, isKu]
  );

  const [sessionId, setSessionId] = useState<string>(() => `chat_${Date.now()}`);
  const [sessions, setSessions] = useState<AiChatSession[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const drawerWidth = Math.min(315, Math.round(Dimensions.get('window').width * 0.8));
  const drawerAnim = useRef(new Animated.Value(0)).current;

  const openHistoryDrawer = () => {
    Haptics.selectionAsync().catch(() => {});
    setHistoryModalOpen(true);
    drawerAnim.setValue(0);
    Animated.timing(drawerAnim, {
      toValue: 1,
      duration: 240,
      useNativeDriver: true,
    }).start();
  };

  const closeHistoryDrawer = (afterClose?: () => void) => {
    Animated.timing(drawerAnim, {
      toValue: 0,
      duration: 190,
      useNativeDriver: true,
    }).start(() => {
      setHistoryModalOpen(false);
      afterClose?.();
    });
  };

  const [messages, setMessages] = useState<AiChatMessage[]>([initialMessage]);
  const [inputText, setInputText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [aiUnavailable, setAiUnavailable] = useState(false);

  const [pendingImage, setPendingImage] = useState<{ uri: string; base64: string } | null>(null);
  const [recordingRef, setRecordingRef] = useState<any>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedCopy, setCopiedCopy] = useState(false);
  const [postUrl, setPostUrl] = useState('');
  const [sparkCode, setSparkCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);

  // Load per-user chat history
  useEffect(() => {
    let active = true;
    loadUserAiChats(user?.email).then((list) => {
      if (active) setSessions(list);
    });
    return () => {
      active = false;
    };
  }, [user?.email]);

  // Recording timer
  useEffect(() => {
    if (!isRecording) {
      setRecordingSec(0);
      return;
    }
    const timer = setInterval(() => setRecordingSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  }, [messages.length, thinking]);

  const persistCurrentSession = async (nextMessages: AiChatMessage[], targetId = sessionId) => {
    const firstUser = nextMessages.find((m) => m.role === 'user');
    if (!firstUser) return;
    const rawTitle = firstUser.text?.trim() || (firstUser.isVoice ? (isKu ? 'نامەی دەنگی' : 'Voice note') : (isKu ? 'وێنە' : 'Photo'));
    const title = rawTitle.length > 42 ? `${rawTitle.slice(0, 42)}...` : rawTitle;

    const updatedSession: AiChatSession = {
      id: targetId,
      title,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
    };

    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== targetId);
      const nextList = [updatedSession, ...filtered].slice(0, 30);
      saveUserAiChats(user?.email, nextList);
      return nextList;
    });
  };

  const startNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    closeHistoryDrawer(() => {
      setSessionId(`chat_${Date.now()}`);
      setMessages([initialMessage]);
      setInputText('');
      setPendingImage(null);
      setPostUrl('');
      setSparkCode('');
    });
  };

  const openSession = (session: AiChatSession) => {
    Haptics.selectionAsync().catch(() => {});
    closeHistoryDrawer(() => {
      setSessionId(session.id);
      setMessages(session.messages.length > 0 ? session.messages : [initialMessage]);
    });
  };

  const deleteSession = (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSessions((prev) => {
      const nextList = prev.filter((s) => s.id !== id);
      saveUserAiChats(user?.email, nextList);
      return nextList;
    });
    if (id === sessionId) {
      setSessionId(`chat_${Date.now()}`);
      setMessages([initialMessage]);
    }
  };

  const handleClearAllHistory = () => {
    Alert.alert(
      isKu ? 'سڕینەوەی مێژوو' : 'Clear History',
      isKu ? 'دڵنیایت لە سڕینەوەی هەموو چاتەکان؟' : 'Delete all chat history?',
      [
        { text: isKu ? 'نەخێر' : 'Cancel', style: 'cancel' },
        {
          text: isKu ? 'سڕینەوە' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            await clearUserAiChats(user?.email);
            setSessions([]);
            startNewChat();
          },
        },
      ]
    );
  };

  const sendPayload = async (opts: {
    text?: string;
    image?: { uri: string; base64: string } | null;
    audioBase64?: string;
    audioDurationSec?: number;
    isVoice?: boolean;
  }) => {
    const cleanText = (opts.text || '').trim();
    if (!cleanText && !opts.image && !opts.audioBase64) return;
    if (thinking) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    const displayText =
      cleanText ||
      (opts.isVoice
        ? isAr
          ? `رسالة صوتية (${opts.audioDurationSec || 1}ث)`
          : isKu
          ? `نامەی دەنگی (${opts.audioDurationSec || 1} چرکە)`
          : `Voice message (${opts.audioDurationSec || 1}s)`
        : isAr
        ? 'تحليل هذه الصورة'
        : isKu
        ? 'ئەم وێنەیە شی بکەرەوە'
        : 'Analyze this image');

    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: displayText,
      imageUri: opts.image?.uri,
      imageBase64: opts.image?.base64,
      audioBase64: opts.audioBase64,
      audioDurationSec: opts.audioDurationSec,
      isVoice: opts.isVoice,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setPendingImage(null);
    setThinking(true);
    persistCurrentSession(nextHistory);

    try {
      const turn = await chatWithSponsorAiAsync({
        history: nextHistory,
        lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
        aiProvider: settings.aiProvider,
        aiApiKey: settings.aiApiKey,
        aiModel: settings.aiModel,
        userEmail: user?.email || '',
      });

      const hasErr = Boolean(turn.hasError || turn.source === 'local');
      setAiUnavailable(hasErr);

      const replyText = hasErr
        ? isAr
          ? 'الذكاء الاصطناعي قيد الصيانة حالياً، يرجى المحاولة لاحقاً.'
          : isKu
          ? 'لە ئێستادا بەشی زیرەکی دەستکرد لە ژێر چاککردن و کارکردندایە، تکایە دواتر هەوڵ بدەرەوە.'
          : 'AI Assistant is currently under maintenance. Please try again later.'
        : turn.reply;

      const assistantMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: replyText,
        choices: hasErr ? [] : turn.choices,
        plan: hasErr ? null : turn.plan,
        source: turn.source,
      };
      const withReply = [...nextHistory, assistantMsg];
      setMessages(withReply);
      persistCurrentSession(withReply);
      Haptics.selectionAsync().catch(() => {});
    } finally {
      setThinking(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          isKu ? 'مۆڵەت پێویستە' : 'Permission Needed',
          isKu ? 'تکایە ڕێگە بە بینینی وێنەکان بدە.' : 'Please allow photo library access.'
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.65,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        let b64 = asset.base64 || '';
        if (!b64 && asset.uri) {
          b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' });
        }
        if (b64) {
          setPendingImage({ uri: asset.uri, base64: b64 });
          Haptics.selectionAsync().catch(() => {});
        }
      }
    } catch {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا وێنە هەڵبژێردرێت.' : 'Could not pick image.');
    }
  };

  const handleToggleVoice = async () => {
    if (isRecording && recordingRef) {
      // Stop and send
      try {
        setIsRecording(false);
        const dur = Math.max(1, recordingSec);
        await recordingRef.stopAndUnloadAsync();
        const uri = recordingRef.getURI();
        setRecordingRef(null);
        if (uri) {
          const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
          if (b64) {
            await sendPayload({ audioBase64: b64, audioDurationSec: dur, isVoice: true });
          }
        }
      } catch {
        setIsRecording(false);
        setRecordingRef(null);
      }
      return;
    }

    // Start recording
    try {
      const { Audio } = await import('expo-av');
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          isKu ? 'مۆڵەتی مایکرۆفۆن' : 'Microphone Permission',
          isKu ? 'تکایە ڕێگە بە مایکرۆفۆن بدە بۆ ناردنی دەنگ.' : 'Please allow microphone access.'
        );
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      setRecordingRef(recording);
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {
      Alert.alert(
        isKu ? 'ڤۆیس ئامادە نییە' : 'Voice Unavailable',
        isKu
          ? 'تۆمارکردنی دەنگ پێویستی بە بیڵدی نوێی ئەپەکە هەیە.'
          : 'Voice recording requires a native app rebuild.'
      );
    }
  };

  const handleCopyMessage = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedMsgId(id);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const handleCopyAdText = async (text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedCopy(true);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedCopy(false), 1800);
  };

  const handleApplyToBuilder = (plan: AiCampaignPlan) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setDraftTargetCities(plan.targetCities);
    const radii: Record<string, number> = {};
    plan.targetCities.forEach((c) => {
      radii[c] = 16;
    });
    setDraftCityRadii(radii);
    setDraftAiCampaign({
      platform: plan.platform,
      objective: plan.objective,
      messageChannel: plan.messageChannel,
      minAge: plan.minAge,
      maxAge: plan.maxAge,
      gender: plan.gender,
      budgetUSD: plan.budgetUSD,
      durationDays: plan.durationDays,
      postUrl: postUrl.trim(),
      sparkCode: sparkCode.trim(),
    });
    router.push('/(app)/sponsor/new-campaign' as never);
  };

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const walletIQD = wallet.balanceIQD ?? Math.round(wallet.balanceUSD * rate);

  const handleDirectLaunch = async (plan: AiCampaignPlan) => {
    if (!user?.email) {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'تکایە سەرەتا بچۆ ژوورەوە.' : 'Please sign in first.');
      return;
    }
    if (!postUrl.trim() || postUrl.trim().length < 8) {
      Alert.alert(
        isKu ? 'لینک پێویستە' : 'Link Required',
        isKu
          ? 'بۆ ناردنی ڕاستەوخۆ، تکایە لینکی پۆست یان ڤیدیۆکە دابنێ (یان دوگمەی «دروستکردنی کەمپەین بەم زانیارییانە» دابگرە).'
          : 'Please enter your post link or open the Campaign Builder.'
      );
      return;
    }

    const feeUSD = calculateSponsorFee(plan.budgetUSD);
    const totalUSD = Number((plan.budgetUSD + feeUSD).toFixed(2));
    const totalIQD = Math.round(totalUSD * rate);

    if (walletIQD < totalIQD) {
      Alert.alert(
        isKu ? 'باڵانس بەش ناکات' : 'Insufficient Balance',
        isKu
          ? `کۆی گشتی ${fmtIQD(totalIQD)} IQD دەوێت، بەڵام باڵانسەکەت ${fmtIQD(walletIQD)} IQDـیە.`
          : `Total needed is ${fmtIQD(totalIQD)} IQD.`,
        [
          { text: isKu ? 'پاشگەزبوونەوە' : 'Cancel', style: 'cancel' },
          { text: isKu ? 'سەرخستنی باڵانس' : 'Top Up', onPress: () => setTopUpOpen(true) },
        ]
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitSponsorCampaign({
        email: user.email,
        businessName: businessName || '',
        platform: plan.platform,
        objective: plan.objective,
        ...(plan.objective === 'messages' && plan.messageChannel
          ? { messageChannel: plan.messageChannel }
          : {}),
        postUrl: postUrl.trim(),
        sparkCode: sparkCode.trim(),
        targetCities: plan.targetCities,
        ageRange: `${plan.minAge} - ${plan.maxAge}`,
        gender: plan.gender,
        notes: 'Created via Froshiar AI',
        budgetUSD: plan.budgetUSD,
        feeUSD,
        exchangeRateIQD: rate,
        durationDays: plan.durationDays,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert(
        isKu ? 'کەمپەین نێردرا' : 'Campaign Submitted',
        isKu ? 'کەمپەینەکەت لە ڕێگەی AI نێردرا و پارەکە لە باڵانس بڕدرا.' : 'Your AI campaign has been submitted.',
        [{ text: isKu ? 'باشە' : 'OK', onPress: () => router.replace('/(app)/sponsor/history' as never) }]
      );
    } catch (err: any) {
      Alert.alert(
        isKu ? 'هەڵە' : 'Error',
        err?.message === 'INSUFFICIENT_BALANCE'
          ? (isKu ? 'باڵانسی ئەکاونتەکەت بەش ناکات.' : 'Insufficient balance.')
          : (isKu ? 'نەتوانرا کەمپەین بنێردرێت.' : 'Could not submit campaign.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const platformLabel = (p: AiCampaignPlan['platform']) => {
    if (p === 'instagram') return isKu ? 'ئینستاگرام' : 'Instagram';
    if (p === 'facebook') return isKu ? 'فەیسبووک' : 'Facebook';
    if (p === 'facebook_instagram') return isKu ? 'فەیسبووک & ئینستاگرام' : 'Facebook & Instagram';
    if (p === 'tiktok') return isKu ? 'تیکتۆک' : 'TikTok';
    return isKu ? 'یوتیوب' : 'YouTube';
  };

  const objectiveLabel = (o: AiCampaignPlan['objective']) => {
    const map: Record<string, string> = {
      messages: isKu ? 'نامە' : 'Messages',
      views: isKu ? 'ڤیو' : 'Views',
      engagement: isKu ? 'ئەکتیڤ' : 'Active',
      profile_visits: isKu ? 'سەردانی پرۆفایل' : 'Profile Visits',
      page_likes: isKu ? 'لایکی پەیج' : 'Page Likes',
      followers: isKu ? 'فۆڵۆو' : 'Followers',
      traffic: isKu ? 'سەردان' : 'Traffic',
      subscribers: isKu ? 'سەبسکرایب' : 'Subscribers',
    };
    return map[o] || o;
  };

  const hasApiKeyConfigured = Boolean(settings.aiApiKey?.trim());
  const isDotActive = hasApiKeyConfigured && !aiUnavailable;
  const onPrimaryText =
    colors.primary.toLowerCase() === '#d4af37' || colors.primary.toLowerCase() === '#f59e0b'
      ? '#0F172A'
      : '#FFFFFF';

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد' : 'AI Assistant'}
        showBack
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity onPress={openHistoryDrawer} style={styles.menuBtn}>
            <Ionicons name="menu-outline" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

      {/* Maintenance Notice when API is unavailable */}
      {aiUnavailable && (
        <View
          style={[
            styles.maintenanceBanner,
            {
              backgroundColor: isDark ? 'rgba(245, 158, 11, 0.16)' : '#FFFBEB',
              borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A',
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          <Ionicons name="construct-outline" size={16} color="#D97706" />
          <Text
            style={[
              { flex: 1, fontSize: 12, color: isDark ? '#FDE68A' : '#92400E', textAlign },
              isKu && { fontFamily: SETTINGS_KURDISH_FONT },
            ]}
          >
            {isAr
              ? 'الذكاء الاصطناعي قيد الصيانة حالياً، يرجى المحاولة لاحقاً.'
              : isKu
              ? 'لە ئێستادا بەشی زیرەکی دەستکرد لە ژێر چاککردن و کارکردندایە، تکایە دواتر هەوڵ بدەرەوە.'
              : 'AI Assistant is currently under maintenance. Please try again later.'}
          </Text>
        </View>
      )}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 6 : 0}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.chatScroll, isTablet && contentContainerStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLatestAssistant = !isUser && idx === messages.length - 1;
            const plan = msg.plan;
            const feeUSD = plan ? calculateSponsorFee(plan.budgetUSD) : 0;
            const feePercent = plan ? getSponsorFeePercent(plan.budgetUSD) : 25;
            const totalIQD = plan ? Math.round((plan.budgetUSD + feeUSD) * rate) : 0;

            return (
              <View key={msg.id} style={{ marginBottom: 14 }}>
                <View
                  style={[
                    styles.bubbleRow,
                    {
                      justifyContent: isUser
                        ? isRTL
                          ? 'flex-start'
                          : 'flex-end'
                        : isRTL
                        ? 'flex-end'
                        : 'flex-start',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      isUser
                        ? {
                            backgroundColor: colors.primary,
                            borderBottomRightRadius: isRTL ? 18 : 4,
                            borderBottomLeftRadius: isRTL ? 4 : 18,
                          }
                        : {
                            backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            borderWidth: 1,
                            borderBottomLeftRadius: isRTL ? 18 : 4,
                            borderBottomRightRadius: isRTL ? 4 : 18,
                          },
                    ]}
                  >
                    {!isUser && (
                      <View
                        style={[
                          styles.aiTag,
                          {
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            justifyContent: 'space-between',
                          },
                        ]}
                      >
                        <View
                          style={{
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            gap: 6,
                          }}
                        >
                          <Ionicons name="sparkles" size={13} color={colors.primary} />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                            Froshiar AI
                          </Text>
                          {/* Single status dot — no model name shown */}
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: isDotActive ? '#10B981' : '#F59E0B' },
                            ]}
                          />
                        </View>

                        <TouchableOpacity
                          onPress={() => handleCopyMessage(msg.id, msg.text)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          style={styles.msgCopyBtn}
                        >
                          <Ionicons
                            name={copiedMsgId === msg.id ? 'checkmark' : 'copy-outline'}
                            size={14}
                            color={copiedMsgId === msg.id ? '#10B981' : colors.gray400}
                          />
                        </TouchableOpacity>
                      </View>
                    )}

                    {msg.imageUri && (
                      <Image
                        source={{ uri: msg.imageUri }}
                        style={styles.bubbleImage}
                        resizeMode="cover"
                      />
                    )}

                    <Text
                      style={[
                        styles.bubbleText,
                        { color: isUser ? onPrimaryText : colors.black, textAlign },
                        isUser && { fontWeight: '700' },
                        isKu && { fontFamily: isUser ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {msg.text}
                    </Text>
                  </View>
                </View>

                {/* Interactive Choice Chips below latest AI message (only when AI asks questions) */}
                {isLatestAssistant && msg.choices && msg.choices.length > 0 && !thinking && (
                  <View
                    style={[
                      styles.choicesWrap,
                      { flexDirection: isRTL ? 'row-reverse' : 'row' },
                    ]}
                  >
                    {msg.choices.map((choice) => (
                      <TouchableOpacity
                        key={choice}
                        activeOpacity={0.82}
                        onPress={() => sendPayload({ text: choice })}
                        style={[
                          styles.choiceChip,
                          {
                            backgroundColor: isDark ? 'rgba(212, 175, 55, 0.14)' : '#FFFBEB',
                            borderColor: isDark ? 'rgba(212, 175, 55, 0.45)' : '#FDE68A',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            {
                              fontSize: 12.5,
                              fontWeight: '700',
                              color: isDark ? '#FDE68A' : '#0F172A',
                            },
                            isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                          ]}
                        >
                          {choice}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Ready-to-Launch Campaign Card inside Chat */}
                {plan && (
                  <View
                    style={[
                      styles.planCard,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.planTitle,
                        { color: colors.black, textAlign },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                      ]}
                    >
                      {plan.headline}
                    </Text>

                    <View style={[styles.specsGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <View style={[styles.specBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'پلاتفۆرم' : 'Platform'}
                        </Text>
                        <Text style={[styles.specVal, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {platformLabel(plan.platform)}
                        </Text>
                      </View>

                      <View style={[styles.specBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'ئامانج' : 'Objective'}
                        </Text>
                        <Text style={[styles.specVal, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {objectiveLabel(plan.objective)}
                          {plan.objective === 'messages' && plan.messageChannel
                            ? ` (${plan.messageChannel === 'whatsapp' ? 'واتس ئەپ' : plan.messageChannel === 'messenger' ? 'مەسنجەر' : 'ئینستا'})`
                            : ''}
                        </Text>
                      </View>

                      <View style={[styles.specBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'بودجە و ماوە' : 'Budget & Days'}
                        </Text>
                        <Text style={[styles.specVal, { color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          ${plan.budgetUSD} • {plan.durationDays} {isKu ? 'ڕۆژ' : 'days'}
                        </Text>
                      </View>

                      <View style={[styles.specBox, { backgroundColor: isDark ? '#0F172A' : '#F8FAFC', borderColor: isDark ? '#334155' : '#E2E8F0' }]}>
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'تەمەن و ڕەگەز' : 'Audience'}
                        </Text>
                        <Text style={[styles.specVal, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {plan.minAge}-{plan.maxAge} • {plan.gender === 'female' ? (isKu ? 'ئافرەت' : 'Female') : plan.gender === 'male' ? (isKu ? 'پیاو' : 'Male') : (isKu ? 'هەردووک' : 'All')}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.citiesLine, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      <Text style={{ fontWeight: '800', color: colors.gray500 }}>{isKu ? 'ناوچەکان: ' : 'Locations: '}</Text>
                      {plan.targetCities.map((c) => getCityLabel(c, lang)).join('، ')}
                    </Text>

                    <View style={[styles.copyBox, { backgroundColor: isDark ? '#0F172A' : '#FFFBEB', borderColor: isDark ? '#334155' : '#FDE68A' }]}>
                      <View style={[styles.copyHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Text style={[styles.copyTitle, { color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {isKu ? 'دەقی ڕیکلامی پێشنیارکراو:' : 'Suggested Ad Copy:'}
                        </Text>
                        <TouchableOpacity onPress={() => handleCopyAdText(plan.adCopySuggestion)} style={styles.copyBtn}>
                          <Ionicons name={copiedCopy ? 'checkmark' : 'copy-outline'} size={14} color={colors.primary} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                            {copiedCopy ? (isKu ? 'کۆپی کرا' : 'Copied') : (isKu ? 'کۆپی' : 'Copy')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.copyText, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        {plan.adCopySuggestion}
                      </Text>
                    </View>

                    <View style={[styles.costLine, { borderTopColor: isDark ? '#334155' : '#E2E8F0', flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: colors.gray500, fontSize: 12 }}>
                        {isKu ? `بودجە + خزمەتگوزاری ${feePercent}%` : `Budget + Fee (${feePercent}%)`}
                      </Text>
                      <Text style={{ color: colors.primary, fontSize: 13.5, fontWeight: '900' }}>
                        {fmtIQD(totalIQD)} IQD
                      </Text>
                    </View>

                    {/* Primary CTA: Open Campaign Builder Pre-filled */}
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleApplyToBuilder(plan)}
                      style={[styles.primaryBtn, { backgroundColor: colors.primary, marginTop: 10 }]}
                    >
                      <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Ionicons name="rocket" size={17} color="#0F172A" />
                        <Text style={[styles.primaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {isKu ? 'دروستکردنی کەمپەین بەم زانیارییانە' : 'Create Campaign with This Plan'}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Optional direct launch */}
                    <View style={{ marginTop: 10, gap: 8 }}>
                      <TextInput
                        value={postUrl}
                        onChangeText={setPostUrl}
                        placeholder={isKu ? 'یان لینکی پۆست دابنێ بۆ ناردنی ڕاستەوخۆ...' : 'Or paste post link to launch directly...'}
                        placeholderTextColor={colors.gray400}
                        autoCapitalize="none"
                        style={[
                          styles.urlInput,
                          {
                            color: colors.black,
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                            textAlign,
                          },
                        ]}
                      />
                      {plan.platform === 'tiktok' && postUrl.trim().length > 0 && (
                        <TextInput
                          value={sparkCode}
                          onChangeText={setSparkCode}
                          placeholder={isKu ? 'کۆدی TikTok Spark Ad (ئارەزوومەندانە)' : 'TikTok Spark Ad Code (Optional)'}
                          placeholderTextColor={colors.gray400}
                          autoCapitalize="none"
                          style={[
                            styles.urlInput,
                            {
                              color: colors.black,
                              backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                              borderColor: isDark ? '#334155' : '#E2E8F0',
                              textAlign,
                            },
                          ]}
                        />
                      )}
                      {postUrl.trim().length > 5 && (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => handleDirectLaunch(plan)}
                          disabled={submitting}
                          style={[styles.secondaryBtn, { borderColor: colors.primary }]}
                        >
                          {submitting ? (
                            <ActivityIndicator color={colors.primary} />
                          ) : (
                            <Text style={[styles.secondaryBtnText, { color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                              {isKu ? 'ناردن و سپۆنسەرکردنی ڕاستەوخۆ' : 'Launch Campaign Now'}
                            </Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}
              </View>
            );
          })}

          {thinking && (
            <View style={[styles.bubbleRow, { justifyContent: isRTL ? 'flex-end' : 'flex-start' }]}>
              <View
                style={[
                  styles.bubble,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    borderWidth: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  },
                ]}
              >
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[{ fontSize: 12.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'يفكر...' : isKu ? 'بیردەکاتەوە...' : 'Thinking...'}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Pending Image Preview */}
        {pendingImage && (
          <View
            style={[
              styles.imagePreviewBar,
              {
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderTopColor: isDark ? '#334155' : '#E2E8F0',
                flexDirection: isRTL ? 'row-reverse' : 'row',
              },
            ]}
          >
            <Image source={{ uri: pendingImage.uri }} style={styles.previewThumb} />
            <Text style={[{ flex: 1, fontSize: 12, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu ? 'وێنەکە ئامادەیە بۆ ناردن' : 'Image ready to send'}
            </Text>
            <TouchableOpacity onPress={() => setPendingImage(null)} style={styles.removeImgBtn}>
              <Ionicons name="close" size={16} color={colors.black} />
            </TouchableOpacity>
          </View>
        )}

        {/* Bottom Chat Input Bar (Image + Voice + Text + Send) */}
        <View
          style={[
            styles.inputBar,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderTopColor: isDark ? '#1E293B' : '#E2E8F0',
              paddingBottom: Math.max(insets.bottom, 10),
              flexDirection: isRTL ? 'row-reverse' : 'row',
            },
          ]}
        >
          {/* Pick Image */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePickImage}
            disabled={thinking || isRecording}
            style={[styles.iconCircleBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
          >
            <Ionicons name="image-outline" size={20} color={colors.primary} />
          </TouchableOpacity>

          {/* Voice Mic */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleToggleVoice}
            disabled={thinking}
            style={[
              styles.iconCircleBtn,
              {
                backgroundColor: isRecording ? '#EF4444' : isDark ? '#1E293B' : '#F1F5F9',
              },
            ]}
          >
            <Ionicons
              name={isRecording ? 'stop' : 'mic-outline'}
              size={20}
              color={isRecording ? '#FFFFFF' : colors.primary}
            />
          </TouchableOpacity>

          {isRecording ? (
            <View style={[styles.recordingBar, { backgroundColor: isDark ? '#1E293B' : '#FEF2F2' }]}>
              <View style={styles.recDot} />
              <Text style={[{ fontSize: 13, fontWeight: '700', color: '#EF4444' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? `تۆمارکردن... ${recordingSec}s (بۆ ناردن دابگرە)` : `Recording ${recordingSec}s...`}
              </Text>
            </View>
          ) : (
            <>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder={
                  isAr
                    ? 'اكتب رسالتك...'
                    : isKu
                    ? 'نامەیەک بنووسە...'
                    : 'Type a message...'
                }
                placeholderTextColor={colors.gray400}
                returnKeyType="send"
                onSubmitEditing={() => sendPayload({ text: inputText, image: pendingImage })}
                style={[
                  styles.chatInput,
                  {
                    color: colors.black,
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    textAlign,
                  },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              />
              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => sendPayload({ text: inputText, image: pendingImage })}
                disabled={(!inputText.trim() && !pendingImage) || thinking}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor:
                      (inputText.trim() || pendingImage) && !thinking
                        ? colors.primary
                        : isDark
                        ? '#334155'
                        : '#CBD5E1',
                  },
                ]}
              >
                <Ionicons
                  name="send"
                  size={17}
                  color={(inputText.trim() || pendingImage) && !thinking ? '#0F172A' : '#FFFFFF'}
                />
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Per-User Chat History Left-Side Drawer (all languages) */}
      <Modal
        visible={historyModalOpen}
        animationType="none"
        transparent
        onRequestClose={() => closeHistoryDrawer()}
      >
        <View style={styles.drawerOverlay}>
          <TouchableWithoutFeedback onPress={() => closeHistoryDrawer()}>
            <Animated.View
              style={[
                styles.drawerBackdrop,
                {
                  opacity: drawerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 1],
                  }),
                },
              ]}
            />
          </TouchableWithoutFeedback>

          <Animated.View
            style={[
              styles.drawerPanel,
              {
                width: drawerWidth,
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                paddingTop: Math.max(insets.top, 16) + 8,
                paddingBottom: Math.max(insets.bottom, 16),
                transform: [
                  {
                    translateX: drawerAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-drawerWidth, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.modalTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'سجل المحادثات' : isKu ? 'مێژووی چاتەکان' : 'Chat History'}
              </Text>
              <TouchableOpacity onPress={() => closeHistoryDrawer()} style={{ padding: 4 }}>
                <Ionicons name="close" size={22} color={colors.gray500} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={startNewChat}
              style={[styles.newChatBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add-circle-outline" size={18} color={onPrimaryText} />
              <Text style={[{ fontSize: 13.5, fontWeight: '800', color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'محادثة جديدة' : isKu ? 'چاتی نوێ دروست بکە' : 'New Chat'}
              </Text>
            </TouchableOpacity>

            <ScrollView style={{ flex: 1, marginTop: 14 }} showsVerticalScrollIndicator={false}>
              {sessions.length === 0 ? (
                <Text style={[{ textAlign: 'center', color: colors.gray500, fontSize: 13, paddingVertical: 28 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isKu ? 'هێشتا هیچ مێژوویەکت نییە.' : 'No saved chats yet.'}
                </Text>
              ) : (
                sessions.map((s) => {
                  const active = s.id === sessionId;
                  return (
                    <View
                      key={s.id}
                      style={[
                        styles.sessionRow,
                        {
                          backgroundColor: active
                            ? isDark
                              ? 'rgba(212, 175, 55, 0.14)'
                              : '#FFFBEB'
                            : isDark
                            ? '#1E293B'
                            : '#F8FAFC',
                          borderColor: active ? colors.primary : isDark ? '#334155' : '#E2E8F0',
                          flexDirection: isRTL ? 'row-reverse' : 'row',
                        },
                      ]}
                    >
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => openSession(s)}
                      >
                        <Text
                          numberOfLines={1}
                          style={[{ fontSize: 13, fontWeight: '700', color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}
                        >
                          {s.title}
                        </Text>
                        <Text style={{ fontSize: 11, color: colors.gray500, textAlign, marginTop: 2 }}>
                          {new Date(s.updatedAt).toLocaleDateString()} • {s.messages.length} {isKu ? 'نامە' : 'msgs'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => deleteSession(s.id)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        style={{ padding: 6 }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </ScrollView>

            {sessions.length > 0 && (
              <TouchableOpacity
                onPress={handleClearAllHistory}
                style={[styles.clearAllBtn, { borderColor: '#EF4444' }]}
              >
                <Ionicons name="trash-outline" size={16} color="#EF4444" />
                <Text style={[{ fontSize: 12.5, fontWeight: '700', color: '#EF4444' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'سڕینەوەی هەموو مێژوو' : 'Clear All History'}
                </Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>
      </Modal>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  maintenanceBanner: {
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  chatScroll: { padding: 14, paddingBottom: 24 },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  bubble: {
    maxWidth: '86%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  aiTag: { alignItems: 'center', gap: 6, marginBottom: 4 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  msgCopyBtn: { padding: 2 },
  bubbleImage: {
    width: 210,
    height: 150,
    borderRadius: 12,
    marginBottom: 8,
  },
  bubbleText: { fontSize: 13.5, lineHeight: 20 },
  choicesWrap: {
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  planCard: {
    marginTop: 12,
    borderRadius: 18,
    borderWidth: 1.4,
    padding: 14,
  },
  planTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  specsGrid: { flexWrap: 'wrap', gap: 8 },
  specBox: {
    width: '48.5%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 9,
  },
  specLbl: { fontSize: 10.5, marginBottom: 2 },
  specVal: { fontSize: 12.5, fontWeight: '800' },
  citiesLine: { fontSize: 12, marginTop: 10, lineHeight: 18 },
  copyBox: {
    marginTop: 10,
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  copyHeader: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  copyTitle: { fontSize: 11.5, fontWeight: '800' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontSize: 12, lineHeight: 18 },
  urlInput: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 12.5,
  },
  costLine: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  btnRow: { alignItems: 'center', justifyContent: 'center', gap: 7 },
  primaryBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#0F172A', fontSize: 13.5, fontWeight: '900' },
  secondaryBtn: {
    height: 42,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 12.5, fontWeight: '800' },
  imagePreviewBar: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  previewThumb: { width: 44, height: 44, borderRadius: 10 },
  removeImgBtn: { padding: 6 },
  inputBar: {
    paddingHorizontal: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 7,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingBar: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444' },
  chatInput: {
    flex: 1,
    height: 40,
    borderRadius: 999,
    paddingHorizontal: 14,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerOverlay: {
    flex: 1,
    position: 'relative',
  },
  drawerBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.48)',
  },
  drawerPanel: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderTopRightRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 20,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 16, fontWeight: '900' },
  newChatBtn: {
    height: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sessionRow: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
    alignItems: 'center',
    gap: 10,
  },
  clearAllBtn: {
    marginTop: 10,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
