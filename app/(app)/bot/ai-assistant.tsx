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
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { useBotStore } from '@/store/botStore';
import {
  chatWithBotAiAsync,
  clearUserBotChats,
  loadUserBotChats,
  saveUserBotChats,
  type BotAiAction,
  type BotChatMessage,
  type BotChatSession,
} from '@/lib/bot/botAiEngine';
import { publishToSocialApi } from '@/lib/bot/botSocialClient';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export default function BotAiAssistantScreen() {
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
  const { settings, initForUser } = useSponsorStore();
  const { addPost, updateRules, connections } = useBotStore();

  useEffect(() => {
    initForUser(user?.email);
  }, [user?.email, initForUser]);

  const initialMessage: BotChatMessage = useMemo(
    () => ({
      id: 'welcome',
      role: 'assistant',
      text: isAr
        ? 'مرحباً! أنا بوتك الذكي. أرسل لي صورة أو فيديو أو أخبرني ماذا تريد أن أنشر أو كيف أرد على التعليقات والرسائل.'
        : isKu
        ? 'سڵاو! من بۆتەکەتم. وێنە یان دەنگم بۆ بنێرە یان پێم بڵێ چ پۆستێک بکەم و چۆن وەڵامی کۆمێنت و نامەکان بدەمەوە.'
        : 'Hi! I am your AI Bot. Send a photo, voice note, or tell me what to post and how to auto-reply to comments and DMs.',
      action: null,
    }),
    [isAr, isKu]
  );

  const [sessionId, setSessionId] = useState<string>(() => `bot_chat_${Date.now()}`);
  const [sessions, setSessions] = useState<BotChatSession[]>([]);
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

  const [messages, setMessages] = useState<BotChatMessage[]>([initialMessage]);
  const [inputText, setInputText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [aiUnavailable, setAiUnavailable] = useState(false);

  const [pendingImage, setPendingImage] = useState<{ uri: string; base64: string } | null>(null);
  const [lastImageUri, setLastImageUri] = useState<string | undefined>(undefined);
  const [recordingRef, setRecordingRef] = useState<any>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);

  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [copiedCaptionId, setCopiedCaptionId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadUserBotChats(user?.email).then((list) => {
      if (active) setSessions(list);
    });
    return () => {
      active = false;
    };
  }, [user?.email]);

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

  const persistCurrentSession = async (nextMessages: BotChatMessage[], targetId = sessionId) => {
    const firstUser = nextMessages.find((m) => m.role === 'user');
    if (!firstUser) return;
    const rawTitle =
      firstUser.text?.trim() ||
      (firstUser.isVoice ? (isKu ? 'نامەی دەنگی' : 'Voice note') : isKu ? 'وێنە' : 'Photo');
    const title = rawTitle.length > 42 ? `${rawTitle.slice(0, 42)}...` : rawTitle;

    const updatedSession: BotChatSession = {
      id: targetId,
      title,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
    };

    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== targetId);
      const nextList = [updatedSession, ...filtered].slice(0, 30);
      saveUserBotChats(user?.email, nextList);
      return nextList;
    });
  };

  const startNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    closeHistoryDrawer(() => {
      setSessionId(`bot_chat_${Date.now()}`);
      setMessages([initialMessage]);
      setInputText('');
      setPendingImage(null);
      setLastImageUri(undefined);
    });
  };

  const openSession = (session: BotChatSession) => {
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
      saveUserBotChats(user?.email, nextList);
      return nextList;
    });
    if (id === sessionId) {
      setSessionId(`bot_chat_${Date.now()}`);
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
            await clearUserBotChats(user?.email);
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
    if (opts.image?.uri) setLastImageUri(opts.image.uri);

    const displayText =
      cleanText ||
      (opts.isVoice
        ? isAr
          ? `رسالة صوتية (${opts.audioDurationSec || 1}ث)`
          : isKu
          ? `نامەی دەنگی (${opts.audioDurationSec || 1} چرکە)`
          : `Voice message (${opts.audioDurationSec || 1}s)`
        : isAr
        ? 'جهّز منشوراً ورداً تلقائياً لهذه الصورة'
        : isKu
        ? 'پۆست و وەڵامدانەوەی ئۆتۆماتیک بۆ ئەم وێنەیە ئامادە بکە'
        : 'Create a post & auto-reply for this photo');

    const userMsg: BotChatMessage = {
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
      const turn = await chatWithBotAiAsync({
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

      const assistantMsg: BotChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: replyText,
        choices: hasErr ? [] : turn.choices,
        action: hasErr ? null : turn.action,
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
        isKu ? 'تۆمارکردنی دەنگ ئامادە نییە.' : 'Voice recording unavailable.'
      );
    }
  };

  const handleExecuteBotAction = async (action: BotAiAction, status: 'published' | 'scheduled') => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    updateRules({
      autoReplyComments: action.autoReplyComments,
      autoReplyMessages: action.autoReplyMessages,
    });

    const scheduledAt =
      status === 'scheduled' ? new Date(Date.now() + 3600 * 1000).toISOString() : undefined;

    const targetKey = action.platform === 'facebook_instagram' ? 'facebook' : action.platform;
    const conn = connections?.[targetKey] || connections?.[action.platform];

    if (!conn?.connected || !conn?.accessToken) {
      addPost({
        platform: action.platform,
        caption: action.caption,
        mediaType: action.mediaType,
        mediaUri: lastImageUri,
        status: 'draft',
        scheduledAt,
        autoReplyComments: action.autoReplyComments,
        autoReplyMessages: action.autoReplyMessages,
      });
      Alert.alert(
        isKu ? 'ئەکاونت نەبەستراوەتەوە' : 'Account Not Connected',
        isKu
          ? 'پۆستەکە وەک ڕەشنووس پاشەکەوت کرا. بۆ بڵاوکردنەوەی ڕاستەقینە سەرەتا ئەکاونتەکەت لە «بەستنەوەی ئەکاونتەکان» ببەستەرەوە.'
          : 'Saved as draft. Connect your social account via OAuth first to publish directly.',
        [
          { text: isKu ? 'باشە' : 'OK' },
          {
            text: isKu ? 'بەستنەوەی ئەکاونت' : 'Connect Account',
            onPress: () => router.push('/(app)/bot/accounts' as never),
          },
        ],
      );
      return;
    }

    const res = await publishToSocialApi({
      platform: action.platform,
      caption: action.caption,
      mediaUrl: lastImageUri?.startsWith('http') ? lastImageUri : undefined,
      mediaType: action.mediaType,
      scheduledAt,
      connection: conn,
    });

    if (!res.ok) {
      addPost({
        platform: action.platform,
        caption: action.caption,
        mediaType: action.mediaType,
        mediaUri: lastImageUri,
        status: 'draft',
        scheduledAt,
        autoReplyComments: action.autoReplyComments,
        autoReplyMessages: action.autoReplyMessages,
      });
      Alert.alert(
        isKu ? 'بڵاوکردنەوە سەرکەوتوو نەبوو' : 'Publish Failed',
        res.error || (isKu ? 'هەڵەیەک لە ناردن بۆ پلاتفۆرمەکە ڕوویدا' : 'Platform API error'),
      );
      return;
    }

    addPost({
      platform: action.platform,
      caption: action.caption,
      mediaType: action.mediaType,
      mediaUri: lastImageUri,
      status,
      scheduledAt,
      externalPostId: res.externalPostId,
      publishedUrl: res.publishedUrl,
      autoReplyComments: action.autoReplyComments,
      autoReplyMessages: action.autoReplyMessages,
    });

    Alert.alert(
      isKu ? 'بە ڕاستی بڵاوکرایەوە' : 'Published!',
      status === 'published'
        ? isKu
          ? 'پۆستەکە بە سەرکەوتوویی لەسەر ئەکاونتەکەت بڵاوکرایەوە.'
          : 'Post published directly to your connected account.'
        : isKu
        ? 'پۆستەکە بە سەرکەوتوویی خشتەدانرا.'
        : 'Post scheduled on your connected account.',
      [
        { text: isKu ? 'باشە' : 'OK' },
        {
          text: isKu ? 'بینینی پۆستەکان' : 'View Posts',
          onPress: () => router.push('/(app)/bot/posts' as never),
        },
      ],
    );
  };

  const handleCopyMessage = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedMsgId(id);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const handleCopyCaption = async (id: string, text: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedCaptionId(id);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedCaptionId(null), 1600);
  };

  const platformLabel = (p: BotAiAction['platform']) => {
    if (p === 'instagram') return isKu ? 'ئینستاگرام' : 'Instagram';
    if (p === 'facebook') return isKu ? 'فەیسبووک' : 'Facebook';
    if (p === 'facebook_instagram') return isKu ? 'فەیسبووک & ئینستاگرام' : 'FB & IG';
    if (p === 'tiktok') return isKu ? 'تیکتۆک' : 'TikTok';
    return isKu ? 'یوتیوب' : 'YouTube';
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
        title={isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد' : 'AI Bot'}
        showBack
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity onPress={openHistoryDrawer} style={styles.menuBtn}>
            <Ionicons name="menu-outline" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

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
            const action = msg.action;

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
                            Froshiar Bot
                          </Text>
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
                        isKu && {
                          fontFamily: isUser ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT,
                        },
                      ]}
                    >
                      {msg.text}
                    </Text>
                  </View>
                </View>

                {/* Quick Choice Chips */}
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

                {/* Bot Action Card (Post + Auto-Reply Rules) */}
                {action && (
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
                      {action.headline}
                    </Text>

                    <View style={[styles.specsGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <View
                        style={[
                          styles.specBox,
                          {
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'پلاتفۆرم' : 'Platform'}
                        </Text>
                        <Text style={[styles.specVal, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {platformLabel(action.platform)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.specBox,
                          {
                            backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                            borderColor: isDark ? '#334155' : '#E2E8F0',
                          },
                        ]}
                      >
                        <Text style={[styles.specLbl, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                          {isKu ? 'وەڵامدانەوەی ئۆتۆماتیک' : 'Auto-Reply'}
                        </Text>
                        <Text style={[styles.specVal, { color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {action.autoReplyComments && action.autoReplyMessages
                            ? isKu
                              ? 'کۆمێنت و نامە ✓'
                              : 'Comments & DMs ✓'
                            : action.autoReplyComments
                            ? isKu
                              ? 'کۆمێنت ✓'
                              : 'Comments ✓'
                            : isKu
                            ? 'نامە ✓'
                            : 'DMs ✓'}
                        </Text>
                      </View>
                    </View>

                    {/* Caption Box */}
                    <View
                      style={[
                        styles.copyBox,
                        {
                          backgroundColor: isDark ? '#0F172A' : '#FFFBEB',
                          borderColor: isDark ? '#334155' : '#FDE68A',
                        },
                      ]}
                    >
                      <View style={[styles.copyHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Text style={[styles.copyTitle, { color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {isKu ? 'دەقی پۆست (Caption):' : 'Post Caption:'}
                        </Text>
                        <TouchableOpacity
                          onPress={() => handleCopyCaption(msg.id, action.caption)}
                          style={styles.copyBtn}
                        >
                          <Ionicons
                            name={copiedCaptionId === msg.id ? 'checkmark' : 'copy-outline'}
                            size={14}
                            color={colors.primary}
                          />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
                            {copiedCaptionId === msg.id ? (isKu ? 'کۆپی کرا' : 'Copied') : isKu ? 'کۆپی' : 'Copy'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.copyText, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        {action.caption}
                      </Text>
                    </View>

                    {/* Sample Auto-Replies */}
                    <View style={{ marginTop: 8, gap: 4 }}>
                      <Text style={[{ fontSize: 11.5, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        <Text style={{ fontWeight: '800', color: colors.black }}>
                          {isKu ? 'وەڵامی کۆمێنت: ' : 'Comment reply: '}
                        </Text>
                        {action.sampleCommentReply}
                      </Text>
                      <Text style={[{ fontSize: 11.5, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        <Text style={{ fontWeight: '800', color: colors.black }}>
                          {isKu ? 'وەڵامی نامە: ' : 'DM reply: '}
                        </Text>
                        {action.sampleDmReply}
                      </Text>
                    </View>

                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 12 }}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleExecuteBotAction(action, 'published')}
                        style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
                      >
                        <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Ionicons name="paper-plane" size={16} color={onPrimaryText} />
                          <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {isKu ? 'پۆستکردن ئێستا' : 'Post Now'}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleExecuteBotAction(action, 'scheduled')}
                        style={[styles.secondaryBtn, { flex: 1, borderColor: colors.primary }]}
                      >
                        <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Ionicons name="time-outline" size={16} color={colors.primary} />
                          <Text style={[styles.secondaryBtnText, { color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {isKu ? 'خشتەی کات' : 'Schedule'}
                          </Text>
                        </View>
                      </TouchableOpacity>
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
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePickImage}
            disabled={thinking || isRecording}
            style={[styles.iconCircleBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
          >
            <Ionicons name="image-outline" size={20} color={colors.primary} />
          </TouchableOpacity>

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
                {isKu ? `تۆمارکردن... ${recordingSec}s` : `Recording ${recordingSec}s...`}
              </Text>
            </View>
          ) : (
            <>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder={isAr ? 'اكتب رسالتك...' : isKu ? 'نامەیەک بنووسە...' : 'Type a message...'}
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
                  color={(inputText.trim() || pendingImage) && !thinking ? onPrimaryText : '#FFFFFF'}
                />
              </TouchableOpacity>
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      {/* Left-side Chat History Drawer (all languages) */}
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
                      <TouchableOpacity style={{ flex: 1 }} onPress={() => openSession(s)}>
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
  bubbleImage: { width: 210, height: 150, borderRadius: 12, marginBottom: 8 },
  bubbleText: { fontSize: 13.5, lineHeight: 20 },
  choicesWrap: { flexWrap: 'wrap', gap: 8, marginTop: 10 },
  choiceChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  planCard: { marginTop: 12, borderRadius: 18, borderWidth: 1.4, padding: 14 },
  planTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  specsGrid: { flexWrap: 'wrap', gap: 8 },
  specBox: { width: '48.5%', borderRadius: 12, borderWidth: 1, padding: 9 },
  specLbl: { fontSize: 10.5, marginBottom: 2 },
  specVal: { fontSize: 12.5, fontWeight: '800' },
  copyBox: { marginTop: 10, borderRadius: 12, borderWidth: 1, padding: 10 },
  copyHeader: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  copyTitle: { fontSize: 11.5, fontWeight: '800' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontSize: 12, lineHeight: 18 },
  btnRow: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryBtn: { height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  primaryBtnText: { fontSize: 13, fontWeight: '900' },
  secondaryBtn: { height: 44, borderRadius: 12, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { fontSize: 13, fontWeight: '800' },
  imagePreviewBar: { paddingHorizontal: 14, paddingVertical: 8, borderTopWidth: 1, alignItems: 'center', gap: 10 },
  previewThumb: { width: 44, height: 44, borderRadius: 10 },
  removeImgBtn: { padding: 6 },
  inputBar: { paddingHorizontal: 10, paddingTop: 10, borderTopWidth: 1, alignItems: 'center', gap: 7 },
  iconCircleBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  recordingBar: { flex: 1, height: 40, borderRadius: 999, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#EF4444' },
  chatInput: { flex: 1, height: 40, borderRadius: 999, paddingHorizontal: 14, fontSize: 13.5 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  drawerOverlay: { flex: 1, position: 'relative' },
  drawerBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.48)' },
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
  modalHeader: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: '900' },
  newChatBtn: { height: 44, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  sessionRow: { padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 8, alignItems: 'center', gap: 10 },
  clearAllBtn: { marginTop: 10, height: 40, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
