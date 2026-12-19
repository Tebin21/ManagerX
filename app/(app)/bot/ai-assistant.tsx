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
  generateBatchRepliesAsync,
  loadUserBotChats,
  saveUserBotChats,
  type BotAiAction,
  type BotChatMessage,
  type BotChatSession,
} from '@/lib/bot/botAiEngine';
import { useBusinessStore } from '@/store/businessStore';
import {
  fetchLiveCommentsForActivePages,
  fetchLiveConversationsForActivePages,
  LiveCommentItem,
  LiveDmItem,
  publishDirectToMetaPages,
  publishToSocialApi,
  replyToLiveComment,
  sendLiveDmReply,
} from '@/lib/bot/botSocialClient';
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
  const { addPost, updateRules, connections, rules } = useBotStore();
  const businessName = useBusinessStore((s) => s.name);

  const activeIgPages = useMemo(
    () => (connections?.instagram?.pages || []).filter((p) => p.active && p.igAccount?.id),
    [connections?.instagram?.pages],
  );
  const activeFbPages = useMemo(
    () => (connections?.facebook?.pages || []).filter((p) => p.active),
    [connections?.facebook?.pages],
  );
  const activePageNames = useMemo(
    () => [
      ...activeIgPages.map((p) => (p.igAccount?.username ? `@${p.igAccount.username}` : p.name)),
      ...activeFbPages.map((p) => p.name),
    ],
    [activeIgPages, activeFbPages],
  );

  const [inboxOpen, setInboxOpen] = useState<'comments' | 'dms' | null>(null);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [liveComments, setLiveComments] = useState<LiveCommentItem[]>([]);
  const [liveDms, setLiveDms] = useState<LiveDmItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [draftingId, setDraftingId] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [onlyUnreplied, setOnlyUnreplied] = useState(false);
  const [autoReplyingAll, setAutoReplyingAll] = useState(false);
  const [autoReplyProgress, setAutoReplyProgress] = useState('');

  const unrepliedCommentsCount = useMemo(
    () => liveComments.filter((c) => !c.isReplied).length,
    [liveComments],
  );
  const unrepliedDmsCount = useMemo(
    () => liveDms.filter((d) => d.isUnreplied).length,
    [liveDms],
  );
  const displayedComments = useMemo(
    () => (onlyUnreplied ? liveComments.filter((c) => !c.isReplied) : liveComments),
    [liveComments, onlyUnreplied],
  );
  const displayedDms = useMemo(
    () => (onlyUnreplied ? liveDms.filter((d) => d.isUnreplied) : liveDms),
    [liveDms, onlyUnreplied],
  );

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
  const [publishingAction, setPublishingAction] = useState<string | null>(null);
  const [editedCaptions, setEditedCaptions] = useState<Record<string, string>>({});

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
      let liveInboxContext: string | undefined;
      const lower = displayText.toLowerCase();
      const needsLiveInbox =
        /کۆمێنت|جواب|وەڵام|نامە|مەسج|پەیج|comment|reply|dm|message|inbox|unreplied|تعليق|رسالة|رد/.test(
          lower,
        ) && (activeIgPages.length > 0 || activeFbPages.length > 0);

      if (needsLiveInbox) {
        try {
          const [fetchedComments, fetchedDms] = await Promise.all([
            fetchLiveCommentsForActivePages({ igPages: activeIgPages, fbPages: activeFbPages }),
            fetchLiveConversationsForActivePages({ igPages: activeIgPages, fbPages: activeFbPages }),
          ]);
          setLiveComments(fetchedComments);
          setLiveDms(fetchedDms);
          const unrepliedC = fetchedComments.filter((c) => !c.isReplied);
          const unrepliedD = fetchedDms.filter((d) => d.isUnreplied);
          const cLines = unrepliedC
            .slice(0, 15)
            .map((c, i) => `${i + 1}. [${c.pageName}] @${c.username} on post "${(c.postCaption || 'Media').slice(0, 35)}": "${c.text}"`)
            .join('\n');
          const dLines = unrepliedD
            .slice(0, 10)
            .map((d, i) => `${i + 1}. [${d.pageName}] ${d.participantName}: "${d.lastMessage}"`)
            .join('\n');
          liveInboxContext = [
            `Total comments fetched: ${fetchedComments.length}, Unreplied comments: ${unrepliedC.length}`,
            cLines ? `Unreplied Comments:\n${cLines}` : 'No unreplied comments found.',
            `Total DMs fetched: ${fetchedDms.length}, Unreplied DMs: ${unrepliedD.length}`,
            dLines ? `Unreplied DMs:\n${dLines}` : 'No unreplied DMs found.',
          ].join('\n\n');
        } catch {}
      }

      const turn = await chatWithBotAiAsync({
        history: nextHistory,
        lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
        aiProvider: settings.aiProvider,
        aiApiKey: settings.aiApiKey,
        aiModel: settings.aiModel,
        userEmail: user?.email || '',
        connectedPages: activePageNames,
        businessName: businessName || undefined,
        liveInboxContext,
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

  const handlePickActionImage = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          isKu ? 'مۆڵەت پێویستە' : 'Permission Needed',
          isKu ? 'تکایە ڕێگە بە بینینی وێنەکان بدە.' : 'Please allow photo library access.',
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.75,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        setLastImageUri(res.assets[0].uri);
        Haptics.selectionAsync().catch(() => {});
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

  const handleExecuteBotAction = async (
    action: BotAiAction,
    status: 'published' | 'scheduled',
    msgId?: string,
  ) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const finalCaption = (msgId && editedCaptions[msgId] !== undefined ? editedCaptions[msgId] : action.caption).trim() || action.caption;
    updateRules({
      autoReplyComments: action.autoReplyComments,
      autoReplyMessages: action.autoReplyMessages,
    });

    const scheduledAt =
      status === 'scheduled' ? new Date(Date.now() + 3600 * 1000).toISOString() : undefined;

    const targetKey = action.platform === 'facebook_instagram' ? 'facebook' : action.platform;
    const conn = connections?.[targetKey] || connections?.[action.platform];
    const hasActiveMeta = activeIgPages.length > 0 || activeFbPages.length > 0;
    const isMetaPlatform =
      action.platform === 'instagram' ||
      action.platform === 'facebook' ||
      action.platform === 'facebook_instagram';

    if ((!conn?.connected || !conn?.accessToken) && !(isMetaPlatform && hasActiveMeta)) {
      addPost({
        platform: action.platform,
        caption: finalCaption,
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

    if (msgId) setPublishingAction(msgId);
    let res: {
      ok: boolean;
      externalPostId?: string;
      publishedUrl?: string;
      skippedIgNoImage?: boolean;
      needsImage?: boolean;
      error?: string;
    };
    try {
      if (isMetaPlatform && status === 'published') {
        res = await publishDirectToMetaPages({
          platform: action.platform,
          caption: finalCaption,
          localMediaUri: lastImageUri,
          mediaType: action.mediaType,
          igPages: activeIgPages,
          fbPages: activeFbPages,
          fallbackConn: conn,
        });
      } else if (conn) {
        res = await publishToSocialApi({
          platform: action.platform,
          caption: finalCaption,
          mediaUrl: lastImageUri?.startsWith('http') ? lastImageUri : undefined,
          mediaType: action.mediaType,
          scheduledAt,
          connection: conn,
        });
      } else {
        res = {
          ok: false,
          error: isKu ? 'ئەکاونتەکە نەبەستراوەتەوە' : 'Account not connected',
        };
      }
    } finally {
      if (msgId) setPublishingAction(null);
    }

    if (!res.ok) {
      addPost({
        platform: action.platform,
        caption: finalCaption,
        mediaType: action.mediaType,
        mediaUri: lastImageUri,
        status: 'draft',
        scheduledAt,
        autoReplyComments: action.autoReplyComments,
        autoReplyMessages: action.autoReplyMessages,
      });
      if (res.needsImage) {
        Alert.alert(
          isKu ? 'وێنە پێویستە بۆ ئینستاگرام' : 'Image Required for Instagram',
          res.error || (isKu ? 'بۆ پۆستکردن لە ئینستاگرام پێویستە وێنەیەک هەڵبژێریت.' : 'Please attach a photo to publish on Instagram.'),
          [
            { text: isKu ? 'باشە' : 'OK' },
            {
              text: isKu ? 'هەڵبژاردنی وێنە' : 'Pick Photo',
              onPress: () => handlePickActionImage(),
            },
          ],
        );
      } else {
        Alert.alert(
          isKu ? 'بڵاوکردنەوە سەرکەوتوو نەبوو' : 'Publish Failed',
          res.error || (isKu ? 'هەڵەیەک لە ناردن بۆ پلاتفۆرمەکە ڕوویدا' : 'Platform API error'),
        );
      }
      return;
    }

    addPost({
      platform: action.platform,
      caption: finalCaption,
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
        ? res.skippedIgNoImage
          ? isKu
            ? 'پۆستەکە لە فەیسبووک بڵاوکرایەوە! (تێبینی: بۆ ئینستاگرام پێویستە وێنەیەک هەڵبژێریت)'
            : 'Published on Facebook! (Note: Instagram requires an image to post.)'
          : isKu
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

  const openInbox = async (tab: 'comments' | 'dms') => {
    Haptics.selectionAsync().catch(() => {});
    setInboxOpen(tab);
    setLoadingInbox(true);
    try {
      if (tab === 'comments') {
        const list = await fetchLiveCommentsForActivePages({ igPages: activeIgPages, fbPages: activeFbPages });
        setLiveComments(list);
      } else {
        const list = await fetchLiveConversationsForActivePages({ igPages: activeIgPages, fbPages: activeFbPages });
        setLiveDms(list);
      }
    } finally {
      setLoadingInbox(false);
    }
  };

  const handleDraftReplyWithAi = async (id: string, promptText: string) => {
    setDraftingId(id);
    try {
      const turn = await chatWithBotAiAsync({
        history: [{ id: `draft_${Date.now()}`, role: 'user', text: promptText }],
        lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
        aiProvider: settings.aiProvider,
        aiApiKey: settings.aiApiKey,
        aiModel: settings.aiModel,
        userEmail: user?.email || '',
        connectedPages: activePageNames,
        businessName: businessName || undefined,
      });
      const draft = turn.action?.sampleCommentReply || turn.action?.sampleDmReply || turn.reply;
      if (draft) {
        setReplyDrafts((prev) => ({ ...prev, [id]: draft }));
      }
    } finally {
      setDraftingId(null);
    }
  };

  const handleSendCommentReply = async (c: LiveCommentItem) => {
    const msg = (replyDrafts[c.id] || '').trim();
    if (!msg) return;
    setSendingId(c.id);
    try {
      const res = await replyToLiveComment({
        commentId: c.id,
        message: msg,
        platform: c.platform,
        accessToken: c.accessToken,
      });
      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setLiveComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, isReplied: true } : x)));
        Alert.alert(isKu ? 'نێردرا' : 'Sent', isKu ? 'وەڵامی کۆمێنتەکە بە سەرکەوتوویی نێردرا.' : 'Comment reply posted!');
        setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
      } else {
        Alert.alert(isKu ? 'هەڵە' : 'Error', res.error || 'Failed to reply');
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleSendDmReply = async (dm: LiveDmItem) => {
    const msg = (replyDrafts[dm.conversationId] || '').trim();
    if (!msg || !dm.participantId) {
      Alert.alert(isKu ? 'ئاگاداری' : 'Notice', isKu ? 'نامەکە بنووسە یان ناسنامەی وەرگر بەردەست نییە' : 'Missing message or recipient');
      return;
    }
    setSendingId(dm.conversationId);
    try {
      const res = await sendLiveDmReply({
        pageId: dm.pageId,
        recipientId: dm.participantId,
        message: msg,
        accessToken: dm.accessToken,
      });
      if (res.ok) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setLiveDms((prev) =>
          prev.map((x) => (x.conversationId === dm.conversationId ? { ...x, isUnreplied: false, unreadCount: 0 } : x)),
        );
        Alert.alert(isKu ? 'نێردرا' : 'Sent', isKu ? 'وەڵامی نامەکە بە سەرکەوتوویی نێردرا.' : 'DM reply sent!');
        setReplyDrafts((prev) => ({ ...prev, [dm.conversationId]: '' }));
      } else {
        Alert.alert(isKu ? 'هەڵە' : 'Error', res.error || 'Failed to send DM');
      }
    } finally {
      setSendingId(null);
    }
  };

  const handleAutoReplyAllUnreplied = async () => {
    if (autoReplyingAll) return;
    if (inboxOpen === 'comments') {
      const targets = liveComments.filter((c) => !c.isReplied).slice(0, 25);
      if (targets.length === 0) return;
      setAutoReplyingAll(true);
      setAutoReplyProgress(isKu ? 'AI...' : 'AI...');
      let sent = 0;
      let lastErr = '';
      try {
        const drafts = await generateBatchRepliesAsync({
          items: targets.map((c) => ({
            id: c.id,
            sender: c.username,
            text: c.text,
            context: c.postCaption,
            pageName: c.pageName,
          })),
          kind: 'comments',
          lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
          aiProvider: settings.aiProvider,
          aiApiKey: settings.aiApiKey,
          aiModel: settings.aiModel,
          businessName: businessName || undefined,
          dmGreetingTemplate: rules.dmGreetingTemplate,
          dmBusinessInfo: rules.dmBusinessInfo,
          dmIncludeSenderName: rules.dmIncludeSenderName,
        });

        const chunkSize = 5;
        for (let i = 0; i < targets.length; i += chunkSize) {
          const chunk = targets.slice(i, i + chunkSize);
          setAutoReplyProgress(`${Math.min(i + chunk.length, targets.length)}/${targets.length}`);
          await Promise.all(
            chunk.map(async (c) => {
              const replyText =
                drafts[c.id] ||
                (isKu ? 'سوپاس بۆ کۆمێنتە جوانەکەت! 🌸' : 'Thank you for your comment! 🌸');
              const res = await replyToLiveComment({
                commentId: c.id,
                message: replyText,
                platform: c.platform,
                accessToken: c.accessToken,
              });
              if (res.ok) {
                sent += 1;
                setLiveComments((prev) => prev.map((x) => (x.id === c.id ? { ...x, isReplied: true } : x)));
              } else if (res.error) {
                lastErr = res.error;
              }
            }),
          );
        }
      } finally {
        setAutoReplyingAll(false);
        setAutoReplyProgress('');
      }
      Alert.alert(
        isKu ? 'ئەنجامی وەڵامدانەوە' : 'Reply Result',
        sent > 0
          ? isKu
            ? `بە سەرکەوتوویی وەڵامی ${sent} لە ${targets.length} کۆمێنت درایەوە.${lastErr ? `\n(${lastErr})` : ''}`
            : `Replied to ${sent}/${targets.length} comments.${lastErr ? ` (${lastErr})` : ''}`
          : lastErr || (isKu ? 'نەتوانرا وەڵامەکان بنێردرێن' : 'Could not post replies'),
      );
    } else if (inboxOpen === 'dms') {
      const targets = liveDms.filter((d) => d.isUnreplied && Boolean(d.participantId)).slice(0, 20);
      if (targets.length === 0) return;
      setAutoReplyingAll(true);
      setAutoReplyProgress(isKu ? 'AI...' : 'AI...');
      let sent = 0;
      let lastErr = '';
      try {
        const drafts = await generateBatchRepliesAsync({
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
          dmGreetingTemplate: rules.dmGreetingTemplate,
          dmBusinessInfo: rules.dmBusinessInfo,
          dmIncludeSenderName: rules.dmIncludeSenderName,
        });

        const chunkSize = 5;
        for (let i = 0; i < targets.length; i += chunkSize) {
          const chunk = targets.slice(i, i + chunkSize);
          setAutoReplyProgress(`${Math.min(i + chunk.length, targets.length)}/${targets.length}`);
          await Promise.all(
            chunk.map(async (dm) => {
              const replyText =
                drafts[dm.conversationId] ||
                (isKu ? 'بەخێربێیت! چۆن دەتوانین یارمەتیت بدەین؟ 🌸' : 'Welcome! How can we help you? 🌸');
              if (!dm.participantId) return;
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
                setLiveDms((prev) =>
                  prev.map((x) => (x.conversationId === dm.conversationId ? { ...x, isUnreplied: false, unreadCount: 0 } : x)),
                );
              } else if (res.error) {
                lastErr = res.error;
              }
            }),
          );
        }
      } finally {
        setAutoReplyingAll(false);
        setAutoReplyProgress('');
      }
      Alert.alert(
        isKu ? 'ئەنجامی وەڵامدانەوە' : 'DM Result',
        sent > 0
          ? isKu
            ? `بە سەرکەوتوویی وەڵامی ${sent} لە ${targets.length} نامە درایەوە.${lastErr ? `\n(${lastErr})` : ''}`
            : `Replied to ${sent}/${targets.length} DMs.${lastErr ? ` (${lastErr})` : ''}`
          : lastErr || (isKu ? 'نەتوانرا نامەکان بنێردرێن' : 'Could not send DMs'),
      );
    }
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

                    {/* Attach / Change Photo for Post */}
                    {action.type === 'publish_post' && (
                      <View style={{ marginTop: 10, gap: 8 }}>
                        {lastImageUri && (
                          <Image
                            source={{ uri: lastImageUri }}
                            style={{
                              width: '100%',
                              height: 150,
                              borderRadius: 10,
                              backgroundColor: isDark ? '#0F172A' : '#E2E8F0',
                            }}
                            resizeMode="cover"
                          />
                        )}
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={handlePickActionImage}
                          style={{
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                            paddingVertical: 8,
                            paddingHorizontal: 12,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: `${colors.primary}55`,
                            backgroundColor: `${colors.primary}12`,
                          }}
                        >
                          <Ionicons name="image-outline" size={16} color={colors.primary} />
                          <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {lastImageUri
                              ? isKu ? 'گۆڕینی وێنەی پۆست' : 'Change Post Photo'
                              : isKu ? 'هەڵبژاردنی وێنە بۆ پۆست (پێویستە بۆ ئینستاگرام)' : 'Attach Photo (Required for Instagram)'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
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
                          {isKu ? 'دەقی پۆست (Caption - دەتوانی دەستکاری بکەیت):' : 'Post Caption (Editable):'}
                        </Text>
                        <TouchableOpacity
                          onPress={() =>
                            handleCopyCaption(
                              msg.id,
                              editedCaptions[msg.id] !== undefined ? editedCaptions[msg.id] : action.caption,
                            )
                          }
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
                      <TextInput
                        value={editedCaptions[msg.id] !== undefined ? editedCaptions[msg.id] : action.caption}
                        onChangeText={(txt) => setEditedCaptions((prev) => ({ ...prev, [msg.id]: txt }))}
                        multiline
                        style={[
                          styles.copyText,
                          {
                            color: colors.black,
                            textAlign,
                            minHeight: 54,
                            paddingVertical: 4,
                          },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                        ]}
                      />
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

                    {action.type === 'reply_unreplied_comments' || action.type === 'reply_unreplied_dms' ? (
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 12 }}>
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => {
                            const targetTab = action.type === 'reply_unreplied_dms' ? 'dms' : 'comments';
                            setInboxOpen(targetTab);
                            setOnlyUnreplied(true);
                          }}
                          style={[styles.primaryBtn, { flex: 1, backgroundColor: '#9333EA' }]}
                        >
                          <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                            <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                              {action.type === 'reply_unreplied_dms'
                                ? isKu ? 'وەڵامدانەوەی نامەکان بە ناوی پەیج' : 'Reply DMs as Page'
                                : isKu ? 'وەڵامدانەوەی کۆمێنتەکان بە ناوی پەیج' : 'Reply Comments as Page'}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 12 }}>
                        <TouchableOpacity
                          activeOpacity={0.85}
                          disabled={publishingAction === msg.id}
                          onPress={() => handleExecuteBotAction(action, 'published', msg.id)}
                          style={[
                            styles.primaryBtn,
                            { flex: 1, backgroundColor: colors.primary, opacity: publishingAction === msg.id ? 0.7 : 1 },
                          ]}
                        >
                          <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            {publishingAction === msg.id ? (
                              <ActivityIndicator size="small" color={onPrimaryText} />
                            ) : (
                              <Ionicons name="paper-plane" size={16} color={onPrimaryText} />
                            )}
                            <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                              {publishingAction === msg.id
                                ? isKu
                                  ? 'بڵاودەکرێتەوە...'
                                  : 'Publishing...'
                                : isKu
                                ? 'پۆستکردن ئێستا'
                                : 'Post Now'}
                            </Text>
                          </View>
                        </TouchableOpacity>

                        <TouchableOpacity
                          activeOpacity={0.85}
                          disabled={publishingAction === msg.id}
                          onPress={() => handleExecuteBotAction(action, 'scheduled', msg.id)}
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
                    )}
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

      {/* Live Comments & DMs AI Auto-Reply Inbox Modal */}
      <Modal
        visible={Boolean(inboxOpen)}
        transparent
        animationType="slide"
        onRequestClose={() => setInboxOpen(null)}
      >
        <View style={styles.inboxOverlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} onPress={() => setInboxOpen(null)} />
          <View
            style={[
              styles.inboxCard,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[styles.modalTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {inboxOpen === 'comments'
                  ? isKu ? 'وەڵامدانەوەی کۆمێنتەکان بە AI' : 'AI Comment Replies'
                  : isKu ? 'وەڵامدانەوەی نامەکان (DM) بە AI' : 'AI DM Replies'}
              </Text>
              <TouchableOpacity onPress={() => setInboxOpen(null)}>
                <Ionicons name="close" size={22} color={colors.black} />
              </TouchableOpacity>
            </View>

            <View style={[styles.inboxTabs, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <TouchableOpacity
                onPress={() => openInbox('comments')}
                style={[
                  styles.inboxTabBtn,
                  {
                    backgroundColor: inboxOpen === 'comments' ? colors.primary : isDark ? '#1E293B' : '#F1F5F9',
                  },
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: inboxOpen === 'comments' ? '#0F172A' : colors.black }}>
                  {isKu ? 'کۆمێنتەکان' : 'Comments'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => openInbox('dms')}
                style={[
                  styles.inboxTabBtn,
                  {
                    backgroundColor: inboxOpen === 'dms' ? colors.primary : isDark ? '#1E293B' : '#F1F5F9',
                  },
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: inboxOpen === 'dms' ? '#0F172A' : colors.black }}>
                  {isKu ? 'نامەکان (DM)' : 'Messages (DM)'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Unreplied Status Banner + Filter + 1-Tap AI Auto-Reply All */}
            {!loadingInbox && (
              <View
                style={[
                  styles.unrepliedBanner,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FEF3C7',
                    borderColor: isDark ? '#334155' : '#FDE68A',
                  },
                ]}
              >
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '800', color: isDark ? '#FBBF24' : '#92400E', flex: 1, textAlign }}>
                    {inboxOpen === 'comments'
                      ? isKu
                        ? `${unrepliedCommentsCount} کۆمێنتی وەڵام نەدراوە هەیە`
                        : `${unrepliedCommentsCount} unreplied comments`
                      : isKu
                        ? `${unrepliedDmsCount} نامەی وەڵام نەدراوە هەیە`
                        : `${unrepliedDmsCount} unreplied messages`}
                  </Text>

                  <TouchableOpacity
                    onPress={() => setOnlyUnreplied((v) => !v)}
                    style={[
                      styles.filterTogglePill,
                      {
                        backgroundColor: onlyUnreplied ? colors.primary : isDark ? '#0F172A' : '#FFFFFF',
                        borderColor: onlyUnreplied ? colors.primary : isDark ? '#475569' : '#CBD5E1',
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '700', color: onlyUnreplied ? '#0F172A' : colors.black }}>
                      {onlyUnreplied ? (isKu ? 'تەنها وەڵام نەدراوەکان' : 'Unreplied Only') : isKu ? 'هەمووی' : 'All'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {((inboxOpen === 'comments' && unrepliedCommentsCount > 0) ||
                  (inboxOpen === 'dms' && unrepliedDmsCount > 0)) && (
                  <TouchableOpacity
                    onPress={handleAutoReplyAllUnreplied}
                    disabled={autoReplyingAll}
                    style={[styles.autoReplyAllBtn, { backgroundColor: '#9333EA' }]}
                  >
                    {autoReplyingAll ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <ActivityIndicator size="small" color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                          {isKu ? `خەریکی وەڵامدانەوەم... ${autoReplyProgress}` : `Replying... ${autoReplyProgress}`}
                        </Text>
                      </View>
                    ) : (
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' }}>
                          {inboxOpen === 'comments'
                            ? isKu ? 'وەڵامدانەوەی هەموو کۆمێنتە نەدراوەکان بە AI' : 'Auto-Reply All Unreplied Comments'
                            : isKu ? 'وەڵامدانەوەی هەموو نامە نەدراوەکان بە AI' : 'Auto-Reply All Unreplied DMs'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            )}

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
              {loadingInbox ? (
                <View style={{ padding: 30, alignItems: 'center' }}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              ) : inboxOpen === 'comments' ? (
                displayedComments.length === 0 ? (
                  <Text style={{ textAlign: 'center', color: colors.gray500, padding: 24, fontSize: 13 }}>
                    {onlyUnreplied
                      ? isKu ? 'هەموو کۆمێنتەکان وەڵامدراونەتەوە!' : 'All comments have been replied to!'
                      : isKu ? 'هیچ کۆمێنتێک نەدۆزرایەوە لە پەیجە چالاکەکان' : 'No recent comments found on active pages.'}
                  </Text>
                ) : (
                  displayedComments.map((c) => (
                    <View
                      key={c.id}
                      style={[
                        styles.inboxItem,
                        {
                          backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                          borderColor: c.isReplied ? (isDark ? '#334155' : '#E2E8F0') : '#F59E0B88',
                        },
                      ]}
                    >
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '800', color: colors.primary }}>{c.username}</Text>
                        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                          <View
                            style={{
                              paddingHorizontal: 7,
                              paddingVertical: 2,
                              borderRadius: 6,
                              backgroundColor: c.isReplied ? '#10B98120' : '#F59E0B22',
                            }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '800', color: c.isReplied ? '#10B981' : '#F59E0B' }}>
                              {c.isReplied ? (isKu ? 'وەڵام دراوەتەوە' : 'Replied') : (isKu ? 'وەڵام نەدراوەتەوە' : 'Unreplied')}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{c.pageName}</Text>
                        </View>
                      </View>
                      {(c.postImageUrl || c.postCaption) && (
                        <View
                          style={{
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            alignItems: 'center',
                            gap: 8,
                            padding: 6,
                            borderRadius: 10,
                            backgroundColor: isDark ? '#0F172A' : '#E2E8F055',
                            marginTop: 4,
                          }}
                        >
                          {c.postImageUrl ? (
                            <Image source={{ uri: c.postImageUrl }} style={{ width: 34, height: 34, borderRadius: 7 }} />
                          ) : null}
                          <Text style={{ flex: 1, fontSize: 11, color: colors.gray500, textAlign }} numberOfLines={2}>
                            {c.postCaption || (isKu ? 'پۆستی وێنە/ڤیدیۆ' : 'Media post')}
                          </Text>
                        </View>
                      )}
                      <Text style={{ fontSize: 13, color: colors.black, textAlign, marginTop: 4 }}>{c.text}</Text>
                      <TextInput
                        value={replyDrafts[c.id] || ''}
                        onChangeText={(val) => setReplyDrafts((prev) => ({ ...prev, [c.id]: val }))}
                        placeholder={isKu ? 'وەڵام بنووسە یان بە AI دروستی بکە...' : 'Write or generate AI reply...'}
                        placeholderTextColor={colors.gray400}
                        multiline
                        style={[
                          styles.inboxInput,
                          {
                            color: colors.black,
                            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                            borderColor: isDark ? '#334155' : '#CBD5E1',
                            textAlign,
                          },
                        ]}
                      />
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 6 }}>
                        <TouchableOpacity
                          onPress={() =>
                            handleDraftReplyWithAi(
                              c.id,
                              `Write a tailored, friendly, short reply as the official page in the customer's language to this ${c.platform} comment on post "${c.postCaption || ''}": "${c.text}". If it is praise/emojis, thank them warmly. If it asks any question (price, how-to, details, download, location, etc.), answer briefly based on the post AND end with "بۆ زانیاری زیاتر نامە بنێرە 📩" (if Kurdish), "للمزيد من المعلومات راسلنا على الخاص 📩" (if Arabic), or "Send us a DM for more details 📩" (if English).`,
                            )
                          }
                          disabled={draftingId === c.id}
                          style={[styles.inboxActionBtn, { backgroundColor: '#9333EA20' }]}
                        >
                          {draftingId === c.id ? (
                            <ActivityIndicator size="small" color="#9333EA" />
                          ) : (
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#9333EA' }}>
                              {isKu ? 'وەڵام بە AI' : 'Draft AI'}
                            </Text>
                          )}
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleSendCommentReply(c)}
                          disabled={sendingId === c.id}
                          style={[styles.inboxActionBtn, { backgroundColor: colors.primary }]}
                        >
                          {sendingId === c.id ? (
                            <ActivityIndicator size="small" color="#0F172A" />
                          ) : (
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                              {isKu ? 'ناردنی وەڵام' : 'Send Reply'}
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )
              ) : displayedDms.length === 0 ? (
                <Text style={{ textAlign: 'center', color: colors.gray500, padding: 24, fontSize: 13 }}>
                  {onlyUnreplied
                    ? isKu ? 'هەموو نامەکان وەڵامدراونەتەوە!' : 'All messages have been replied to!'
                    : isKu ? 'هیچ نامەیەک نەدۆزرایەوە لە پەیجە چالاکەکان' : 'No recent DM conversations found.'}
                </Text>
              ) : (
                displayedDms.map((dm) => (
                  <View
                    key={dm.conversationId}
                    style={[
                      styles.inboxItem,
                      {
                        backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                        borderColor: dm.isUnreplied ? '#F59E0B88' : isDark ? '#334155' : '#E2E8F0',
                      },
                    ]}
                  >
                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 12, fontWeight: '800', color: '#3B82F6' }}>{dm.participantName}</Text>
                      <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                        <View
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                            backgroundColor: dm.isUnreplied ? '#F59E0B22' : '#10B98120',
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '800', color: dm.isUnreplied ? '#F59E0B' : '#10B981' }}>
                            {dm.isUnreplied ? (isKu ? 'وەڵام نەدراوەتەوە' : 'Unreplied') : (isKu ? 'وەڵام دراوەتەوە' : 'Replied')}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 10.5, color: colors.gray500 }}>{dm.pageName}</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 13, color: colors.black, textAlign, marginTop: 4 }}>
                      {dm.lastMessage || (isKu ? 'گفتوگۆی چالاک' : 'Active conversation')}
                    </Text>
                    <TextInput
                      value={replyDrafts[dm.conversationId] || ''}
                      onChangeText={(val) => setReplyDrafts((prev) => ({ ...prev, [dm.conversationId]: val }))}
                      placeholder={isKu ? 'وەڵامی نامەکە بنووسە یان بە AI دروستی بکە...' : 'Write or generate AI DM reply...'}
                      placeholderTextColor={colors.gray400}
                      multiline
                      style={[
                        styles.inboxInput,
                        {
                          color: colors.black,
                          backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                          borderColor: isDark ? '#334155' : '#CBD5E1',
                          textAlign,
                        },
                      ]}
                    />
                    <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8, marginTop: 6 }}>
                      <TouchableOpacity
                        onPress={() =>
                          handleDraftReplyWithAi(
                            dm.conversationId,
                            `Write a helpful, persuasive customer DM reply in the customer's language to this message from ${dm.participantName} on ${dm.pageName}: "${dm.lastMessage}"`,
                          )
                        }
                        disabled={draftingId === dm.conversationId}
                        style={[styles.inboxActionBtn, { backgroundColor: '#9333EA20' }]}
                      >
                        {draftingId === dm.conversationId ? (
                          <ActivityIndicator size="small" color="#9333EA" />
                        ) : (
                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#9333EA' }}>
                            {isKu ? 'وەڵام بە AI' : 'Draft AI'}
                          </Text>
                        )}
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleSendDmReply(dm)}
                        disabled={sendingId === dm.conversationId}
                        style={[styles.inboxActionBtn, { backgroundColor: colors.primary }]}
                      >
                        {sendingId === dm.conversationId ? (
                          <ActivityIndicator size="small" color="#0F172A" />
                        ) : (
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
                            {isKu ? 'ناردنی نامە' : 'Send DM'}
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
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
  quickToolsBar: { maxHeight: 46, borderTopWidth: 1 },
  quickToolsContent: { paddingHorizontal: 10, paddingVertical: 6, gap: 8, alignItems: 'center' },
  quickToolChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  inboxOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end', padding: 12 },
  inboxCard: { borderRadius: 22, borderWidth: 1, padding: 16, gap: 10 },
  inboxTabs: { gap: 8 },
  inboxTabBtn: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  inboxItem: { borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 10, gap: 4 },
  inboxInput: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12.5, marginTop: 6, minHeight: 42 },
  inboxActionBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  unrepliedBanner: { borderRadius: 14, borderWidth: 1, padding: 10, gap: 8 },
  filterTogglePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  autoReplyAllBtn: { borderRadius: 12, paddingVertical: 10, alignItems: 'center', justifyContent: 'center' },
});
