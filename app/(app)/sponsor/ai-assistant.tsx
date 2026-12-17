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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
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
  type AiCampaignPlan,
  type AiChatMessage,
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
        ? 'مرحباً! أنا مساعدك الذكي لإنشاء أفضل حملة إعلانية. أخبرني ما الذي تريد الترويج له أو اختر من الخيارات:'
        : isKu
        ? 'سڵاو! من یاریدەدەری زیرەکی دەستکردم بۆ دروستکردنی باشترین سپۆنسەر. پێم بڵێ کارەکەت چیە یان یەکێک لەم هەڵبژاردنانە دابگرە:'
        : 'Hi! I am your AI Ads Assistant. Tell me what you want to promote or pick an option below:',
      choices: isAr
        ? ['أزياء وملابس', 'مطعم وكافيه', 'تجميل وعناية', 'موبايل وإلكترونيات', 'خدمات أخرى']
        : isKu
        ? ['جلوبەرگ و فاشن', 'خواردنگە و کافێ', 'جوانکاری و میکیاج', 'مۆبایل و تەکنەلۆژیا', 'خزمەتگوزاری تر']
        : ['Fashion & Clothing', 'Restaurant & Cafe', 'Beauty & Care', 'Mobile & Tech', 'Other Business'],
      plan: null,
    }),
    [isAr, isKu]
  );

  const [messages, setMessages] = useState<AiChatMessage[]>([initialMessage]);
  const [inputText, setInputText] = useState('');
  const [thinking, setThinking] = useState(false);
  const [postUrl, setPostUrl] = useState('');
  const [sparkCode, setSparkCode] = useState('');
  const [copiedCopy, setCopiedCopy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);

  useEffect(() => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  }, [messages.length, thinking]);

  const resetChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setMessages([initialMessage]);
    setInputText('');
    setPostUrl('');
    setSparkCode('');
    setCopiedCopy(false);
  };

  const sendMessage = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || thinking) return;

    // Handle "Start over" quick choice
    if (
      clean === 'دەستپێکردنەوەی نوێ' ||
      clean === 'خطة جديدة' ||
      clean === 'Start over'
    ) {
      resetChat();
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const userMsg: AiChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText('');
    setThinking(true);

    try {
      const turn = await chatWithSponsorAiAsync({
        history: nextHistory,
        lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
        aiProvider: settings.aiProvider,
        aiApiKey: settings.aiApiKey,
        aiModel: settings.aiModel,
        userEmail: user?.email || '',
      });

      const assistantMsg: AiChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: turn.reply,
        choices: turn.choices,
        plan: turn.plan,
        source: turn.source,
        modelUsed: turn.modelUsed,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      Haptics.selectionAsync().catch(() => {});
    } finally {
      setThinking(false);
    }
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
          ? 'بۆ ناردنی ڕاستەوخۆ، تکایە لینکی پۆست یان ڤیدیۆکە دابنێ (یان دوگمەی «دەستکاریکردن لە سپۆنسەر» دابگرە).'
          : 'Please enter your post or video link to launch directly.'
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
        notes: 'Created via AI Sponsor Chat',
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

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد (AI)' : 'AI Sponsor Chat'}
        showBack
        onBack={() => router.back()}
        rightAction={
          <TouchableOpacity onPress={resetChat} style={styles.resetBtn}>
            <Ionicons name="refresh-outline" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        }
      />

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
                            backgroundColor: '#9333EA',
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
                      <View style={[styles.aiTag, { flexDirection: isRTL ? 'row-reverse' : 'row', justifyContent: 'space-between' }]}>
                        <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 5 }}>
                          <Ionicons name="sparkles" size={13} color="#A855F7" />
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#A855F7' }}>
                            Froshiar AI
                          </Text>
                        </View>
                        {msg.source && (
                          <Text
                            style={{
                              fontSize: 9.5,
                              fontWeight: '700',
                              color: msg.source === 'local' ? '#F59E0B' : '#10B981',
                            }}
                          >
                            {msg.source === 'gemini'
                              ? 'Gemini Live'
                              : msg.source === 'openai'
                              ? 'ChatGPT Live'
                              : 'Offline'}
                          </Text>
                        )}
                      </View>
                    )}

                    <Text
                      style={[
                        styles.bubbleText,
                        { color: isUser ? '#FFFFFF' : colors.black, textAlign },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                      ]}
                    >
                      {msg.text}
                    </Text>
                  </View>
                </View>

                {/* Interactive Choice Chips below latest AI message */}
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
                        onPress={() => sendMessage(choice)}
                        style={[
                          styles.choiceChip,
                          {
                            backgroundColor: isDark ? '#2E1065' : '#FAF5FF',
                            borderColor: isDark ? '#7E22CE' : '#D8B4FE',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            {
                              fontSize: 12.5,
                              fontWeight: '700',
                              color: isDark ? '#F3E8FF' : '#6B21A8',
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
                        borderColor: isDark ? '#4C1D95' : '#D8B4FE',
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

                    <View style={[styles.copyBox, { backgroundColor: isDark ? '#0F172A' : '#FAF5FF', borderColor: isDark ? '#4C1D95' : '#E9D5FF' }]}>
                      <View style={[styles.copyHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                        <Text style={[styles.copyTitle, { color: isDark ? '#E9D5FF' : '#7E22CE' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                          {isKu ? 'دەقی ڕیکلامی پێشنیارکراو:' : 'Suggested Ad Copy:'}
                        </Text>
                        <TouchableOpacity onPress={() => handleCopyAdText(plan.adCopySuggestion)} style={styles.copyBtn}>
                          <Ionicons name={copiedCopy ? 'checkmark' : 'copy-outline'} size={14} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                          <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#E9D5FF' : '#7E22CE' }}>
                            {copiedCopy ? (isKu ? 'کۆپی کرا' : 'Copied') : (isKu ? 'کۆپی' : 'Copy')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                      <Text style={[styles.copyText, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                        {plan.adCopySuggestion}
                      </Text>
                    </View>

                    {/* Optional Link & Spark Code */}
                    <View style={{ marginTop: 10, gap: 8 }}>
                      <TextInput
                        value={postUrl}
                        onChangeText={setPostUrl}
                        placeholder={isKu ? 'لینکی پۆست یان ڤیدیۆ (بۆ ناردنی ڕاستەوخۆ)...' : 'Post or video link...'}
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
                      {plan.platform === 'tiktok' && (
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
                    </View>

                    <View style={[styles.costLine, { borderTopColor: isDark ? '#334155' : '#E2E8F0', flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                      <Text style={{ color: colors.gray500, fontSize: 12 }}>
                        {isKu ? `بودجە + خزمەتگوزاری ${feePercent}%` : `Budget + Fee (${feePercent}%)`}
                      </Text>
                      <Text style={{ color: colors.primary, fontSize: 13.5, fontWeight: '900' }}>
                        {fmtIQD(totalIQD)} IQD
                      </Text>
                    </View>

                    <View style={{ gap: 8, marginTop: 10 }}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleApplyToBuilder(plan)}
                        style={[styles.secondaryBtn, { borderColor: '#9333EA', backgroundColor: isDark ? 'rgba(147, 51, 234, 0.16)' : '#FAF5FF' }]}
                      >
                        <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                          <Ionicons name="options-outline" size={17} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                          <Text style={[styles.secondaryBtnText, { color: isDark ? '#E9D5FF' : '#7E22CE' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                            {isKu ? 'دەستکاریکردن لە سپۆنسەر' : 'Edit in Campaign Builder'}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => handleDirectLaunch(plan)}
                        disabled={submitting}
                        style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                      >
                        {submitting ? (
                          <ActivityIndicator color="#0F172A" />
                        ) : (
                          <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                            <Ionicons name="rocket" size={17} color="#0F172A" />
                            <Text style={[styles.primaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                              {isKu ? 'ناردن و سپۆنسەرکردنی ڕاستەوخۆ' : 'Launch Campaign Now'}
                            </Text>
                          </View>
                        )}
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
                <ActivityIndicator size="small" color="#A855F7" />
                <Text style={[{ fontSize: 12.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? 'يفكر...' : isKu ? 'بیردەکاتەوە...' : 'Thinking...'}
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Bottom Chat Input Bar */}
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
          <TextInput
            value={inputText}
            onChangeText={setInputText}
            placeholder={
              isAr
                ? 'اكتب رسالتك للذكاء الاصطناعي...'
                : isKu
                ? 'نامەیەک بنووسە بۆ زیرەکی دەستکرد...'
                : 'Message AI assistant...'
            }
            placeholderTextColor={colors.gray400}
            returnKeyType="send"
            onSubmitEditing={() => sendMessage(inputText)}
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
            onPress={() => sendMessage(inputText)}
            disabled={!inputText.trim() || thinking}
            style={[
              styles.sendBtn,
              {
                backgroundColor: inputText.trim() && !thinking ? '#9333EA' : isDark ? '#334155' : '#CBD5E1',
              },
            ]}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  resetBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatScroll: { padding: 14, paddingBottom: 24 },
  bubbleRow: { flexDirection: 'row', width: '100%' },
  bubble: {
    maxWidth: '86%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  aiTag: { alignItems: 'center', gap: 5, marginBottom: 4 },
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
    borderWidth: 1.3,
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
  secondaryBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13, fontWeight: '800' },
  primaryBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#0F172A', fontSize: 13.5, fontWeight: '900' },
  inputBar: {
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    paddingHorizontal: 16,
    fontSize: 13.5,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
