import React, { useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { TopUpModal } from '@/components/sponsor/TopUpModal';
import { getCityLabel } from '@/components/sponsor/CityPickerModal';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { generateAiCampaignPlanAsync, type AiCampaignPlan } from '@/lib/sponsor/aiCampaignEngine';
import { calculateSponsorFee, getSponsorFeePercent, submitSponsorCampaign } from '@/lib/sponsor/sponsorService';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

export default function SponsorAiAssistantScreen() {
  const router = useRouter();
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
    setDraftTargetCities,
    setDraftCityRadii,
    setDraftAiCampaign,
  } = useSponsorStore();

  const [prompt, setPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [plan, setPlan] = useState<AiCampaignPlan | null>(null);
  const [postUrl, setPostUrl] = useState('');
  const [sparkCode, setSparkCode] = useState('');
  const [copiedCopy, setCopiedCopy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);

  const presets = useMemo(
    () => [
      {
        id: 'women',
        label: isAr ? 'أزياء نسائية' : isKu ? 'جلوبەرگی ئافرەتان' : 'Women Fashion',
        prompt: isAr
          ? 'لدي متجر ملابس نسائية في أربيل والسليمانية، أريد زيادة الرسائل والمبيعات بميزانية 30 دولار على إنستغرام'
          : isKu
          ? 'فرۆشگای جلوبەرگی ئافرەتانم هەیە لە هەولێر و سلێمانی، دەمەوێت بە 30 دۆلار نامە و فرۆش زیاد بکەم لە ئینستاگرام'
          : 'Women fashion store in Erbil and Sulaymaniyah, want more Instagram messages with $30 budget',
      },
      {
        id: 'cafe',
        label: isAr ? 'مطعم وكافيه' : isKu ? 'خواردنگە و کافێ' : 'Cafe & Food',
        prompt: isAr
          ? 'مطعم وكافيه في السليمانية، لدينا فيديو ريلز ونريد مشاهدات وتفاعل في المدينة بميزانية 20 دولار'
          : isKu
          ? 'کافێ و خواردنگەمان هەیە لە سلێمانی، ڤیدیۆی ڕیڵزمان هەیە و دەمانەوێت ڤیو و ئەکتیڤی زۆر بێت بە 20 دۆلار'
          : 'Cafe in Sulaymaniyah with a reel video, want views and engagement for $20',
      },
      {
        id: 'beauty',
        label: isAr ? 'تجميل وعناية' : isKu ? 'جوانکاری و میکیاج' : 'Beauty Care',
        prompt: isAr
          ? 'منتجات تجميل وعناية بالبشرة في كل كردستان، أريد رسائل واتساب بميزانية 40 دولار'
          : isKu
          ? 'بەرهەمی جوانکاری و چاودێری پێستم هەیە لە هەموو کوردستان، دەمەوێت نامەی واتس ئەپم بۆ بێت بە 40 دۆلار'
          : 'Beauty & skincare in Kurdistan, want WhatsApp messages with $40 budget',
      },
      {
        id: 'tech',
        label: isAr ? 'موبايل وإلكترونيات' : isKu ? 'مۆبایل و تەکنەلۆژیا' : 'Tech & Mobile',
        prompt: isAr
          ? 'محل موبايلات في أربيل وبغداد، نريد إعلان تيك توك بميزانية 50 دولار لزيادة المشاهدات والرسائل'
          : isKu
          ? 'فرۆشگای مۆبایل لە هەولێر و بەغدا، دەمەوێت ڕیکلامی تیکتۆک بکەم بە 50 دۆلار بۆ نامە و فرۆش'
          : 'Mobile shop in Erbil and Baghdad, TikTok campaign with $50 for messages',
      },
    ],
    [isAr, isKu]
  );

  const handleGenerate = async () => {
    const clean = prompt.trim();
    if (!clean) {
      Alert.alert(
        isKu ? 'ئاگاداری' : 'Notice',
        isKu
          ? 'تکایە باسی کارەکەت یان داواکارییەکەت بنووسە بۆ زیرەکی دەستکرد.'
          : 'Please describe your business or ad goal for the AI.'
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setGenerating(true);
    setCopiedCopy(false);

    try {
      const result = await generateAiCampaignPlanAsync({
        prompt: clean,
        lang: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'ku',
        aiProvider: settings.aiProvider,
        aiApiKey: settings.aiApiKey,
        aiModel: settings.aiModel,
      });
      setPlan(result);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyAdText = async () => {
    if (!plan) return;
    await Clipboard.setStringAsync(plan.adCopySuggestion);
    setCopiedCopy(true);
    Haptics.selectionAsync().catch(() => {});
    setTimeout(() => setCopiedCopy(false), 1800);
  };

  const handleApplyToBuilder = () => {
    if (!plan) return;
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
  const feeUSD = plan ? calculateSponsorFee(plan.budgetUSD) : 0;
  const feePercent = plan ? getSponsorFeePercent(plan.budgetUSD) : 25;
  const totalUSD = plan ? Number((plan.budgetUSD + feeUSD).toFixed(2)) : 0;
  const totalIQD = Math.round(totalUSD * rate);

  const handleDirectLaunch = async () => {
    if (!plan) return;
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
        notes: 'Created via AI Sponsor Assistant',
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
        title={isAr ? 'الذكاء الاصطناعي' : isKu ? 'زیرەکی دەستکرد (AI)' : 'AI Sponsor Assistant'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollBody, isTablet && contentContainerStyle]}
      >
        {/* AI Hero Card */}
        <LinearGradient
          colors={isDark ? ['#2E1065', '#0F172A'] : ['#4C1D95', '#1E1B4B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={[styles.heroRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={styles.heroIconBox}>
              <Ionicons name="sparkles" size={22} color="#E9D5FF" />
            </View>
            <View style={{ flex: 1, alignItems: isRTL ? 'flex-end' : 'flex-start' }}>
              <Text style={[styles.heroTitle, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'مساعد الإعلانات الذكي' : isKu ? 'دروستکەری سپۆنسەر بە زیرەکی دەستکرد' : 'AI Campaign Strategist'}
              </Text>
              <Text style={[styles.heroSub, { textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr
                  ? 'اكتب هدفك وميزانيتك وسينشئ الذكاء الاصطناعي أفضل حملة لك'
                  : isKu
                  ? 'باسی کارەکەت، شار، بودجە و ئامانجەکەت بنووسە تا AI باشترین کەمپەینت بۆ دروست بکات'
                  : 'Describe your product, city, and budget — AI builds the optimal ad plan'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        {/* Prompt Input & Presets */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'ما الذي تريد الترويج له؟' : isKu ? 'چیت دەوێت سپۆنسەر بکەیت؟' : 'What do you want to promote?'}
          </Text>

          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            multiline
            numberOfLines={4}
            placeholder={
              isAr
                ? 'مثال: لدي متجر ملابس في أربيل وأريد زيادة الرسائل بميزانية 30 دولار...'
                : isKu
                ? 'نموونە: فرۆشگای جلوبەرگی ئافرەتانم هەیە لە سلێمانی، دەمەوێت بە 30 دۆلار نامە و فرۆش زیاد بکەم...'
                : 'e.g., Women fashion shop in Erbil, want Instagram messages with $30 budget...'
            }
            placeholderTextColor={colors.gray400}
            style={[
              styles.promptInput,
              {
                color: colors.black,
                backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                textAlign,
              },
              isKu && { fontFamily: SETTINGS_KURDISH_FONT },
            ]}
          />

          {/* Quick Example Presets */}
          <Text style={[styles.presetLabel, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
            {isAr ? 'أمثلة سريعة:' : isKu ? 'نموونەی خێرا:' : 'Quick examples:'}
          </Text>
          <View style={[styles.presetsWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {presets.map((p) => (
              <TouchableOpacity
                key={p.id}
                activeOpacity={0.8}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setPrompt(p.prompt);
                }}
                style={[
                  styles.presetChip,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#FAF5FF',
                    borderColor: isDark ? '#4C1D95' : '#E9D5FF',
                  },
                ]}
              >
                <Text
                  style={[
                    { fontSize: 11.5, fontWeight: '700', color: isDark ? '#E9D5FF' : '#7E22CE' },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            activeOpacity={0.86}
            onPress={handleGenerate}
            disabled={generating}
            style={[styles.generateBtn, { backgroundColor: '#9333EA' }]}
          >
            {generating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Ionicons name="sparkles" size={18} color="#FFFFFF" />
                <Text style={[styles.generateBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'إنشاء الخطة بالذكاء الاصطناعي' : isKu ? 'دروستکردنی باشترین پلان بە AI' : 'Generate Best Campaign with AI'}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </PremiumCard>

        {/* Generated AI Campaign Plan */}
        {plan && (
          <PremiumCard style={styles.card}>
            <View style={[styles.planHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <View style={styles.planBadge}>
                <Ionicons name="sparkles" size={14} color="#7E22CE" />
              </View>
              <Text style={[styles.planTitle, { color: colors.black, textAlign, flex: 1 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {plan.headline}
              </Text>
            </View>

            <Text style={[styles.planSummary, { color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {plan.strategySummary}
            </Text>

            {/* Key Specs Grid */}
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

            {/* Target Cities */}
            <Text style={[styles.citiesLine, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              <Text style={{ fontWeight: '800', color: colors.gray500 }}>{isKu ? 'ناوچەکان: ' : 'Locations: '}</Text>
              {plan.targetCities.map((c) => getCityLabel(c, lang)).join('، ')}
            </Text>

            {/* Ad Copy Suggestion */}
            <View style={[styles.copyBox, { backgroundColor: isDark ? '#1E293B' : '#FAF5FF', borderColor: isDark ? '#4C1D95' : '#E9D5FF' }]}>
              <View style={[styles.copyHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <Text style={[styles.copyTitle, { color: isDark ? '#E9D5FF' : '#7E22CE' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'نموونەی دەقی ڕیکلام (Ad Copy):' : 'Suggested Ad Copy:'}
                </Text>
                <TouchableOpacity onPress={handleCopyAdText} style={styles.copyBtn}>
                  <Ionicons name={copiedCopy ? 'checkmark' : 'copy-outline'} size={15} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                  <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#E9D5FF' : '#7E22CE' }}>
                    {copiedCopy ? (isKu ? 'کۆپی کرا' : 'Copied') : (isKu ? 'کۆپی' : 'Copy')}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={[styles.copyText, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {plan.adCopySuggestion}
              </Text>
            </View>

            {/* AI Tips */}
            <View style={{ marginTop: 12, gap: 6 }}>
              {plan.tips.map((tip, idx) => (
                <View key={idx} style={[styles.tipRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Ionicons name="checkmark-circle" size={15} color="#10B981" />
                  <Text style={[styles.tipText, { color: colors.gray500, textAlign, flex: 1 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                    {tip}
                  </Text>
                </View>
              ))}
            </View>

            {/* Optional Post URL & Spark Code for Direct Launch */}
            <View style={{ marginTop: 14, gap: 8 }}>
              <Text style={[styles.secTitle, { color: colors.black, textAlign, marginBottom: 2 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'لینکی پۆست یان ڤیدیۆ (بۆ ناردنی ڕاستەوخۆ)' : 'Post Link (Optional for direct launch)'}
              </Text>
              <TextInput
                value={postUrl}
                onChangeText={setPostUrl}
                placeholder="https://..."
                placeholderTextColor={colors.gray400}
                autoCapitalize="none"
                style={[
                  styles.urlInput,
                  {
                    color: colors.black,
                    backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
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
                    },
                  ]}
                />
              )}
            </View>

            {/* Cost Summary */}
            <View style={[styles.costLine, { borderTopColor: isDark ? '#334155' : '#E2E8F0', flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={{ color: colors.gray500, fontSize: 12.5 }}>
                {isKu ? `بودجە $${plan.budgetUSD} + خزمەتگوزاری ${feePercent}% ($${feeUSD.toFixed(2)})` : `Budget + Fee (${feePercent}%)`}
              </Text>
              <Text style={{ color: colors.primary, fontSize: 13.5, fontWeight: '900' }}>
                {fmtIQD(totalIQD)} IQD
              </Text>
            </View>

            {/* Action Buttons */}
            <View style={{ gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={handleApplyToBuilder}
                style={[styles.secondaryBtn, { borderColor: '#9333EA', backgroundColor: isDark ? 'rgba(147, 51, 234, 0.16)' : '#FAF5FF' }]}
              >
                <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  <Ionicons name="options-outline" size={18} color={isDark ? '#E9D5FF' : '#7E22CE'} />
                  <Text style={[styles.secondaryBtnText, { color: isDark ? '#E9D5FF' : '#7E22CE' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'کردنەوە و دەستکاریکردن لە سپۆنسەر' : 'Open & Customize in Builder'}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.86}
                onPress={handleDirectLaunch}
                disabled={submitting}
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
              >
                {submitting ? (
                  <ActivityIndicator color="#0F172A" />
                ) : (
                  <View style={[styles.btnRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                    <Ionicons name="rocket" size={18} color="#0F172A" />
                    <Text style={[styles.primaryBtnText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isKu ? 'ناردن و سپۆنسەرکردنی ڕاستەوخۆ' : 'Launch Campaign Now'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </PremiumCard>
        )}
      </ScrollView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { padding: 16, paddingBottom: 48 },
  heroCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.35)',
  },
  heroRow: { alignItems: 'center', gap: 12 },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(168, 85, 247, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  heroSub: { color: '#E9D5FF', fontSize: 12, marginTop: 3, lineHeight: 18 },
  card: { padding: 14, marginBottom: 14 },
  secTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  promptInput: {
    minHeight: 96,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    fontSize: 13.5,
    textAlignVertical: 'top',
  },
  presetLabel: { fontSize: 11.5, marginTop: 12, marginBottom: 8 },
  presetsWrap: { flexWrap: 'wrap', gap: 8 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  generateBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  generateBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  btnRow: { alignItems: 'center', justifyContent: 'center', gap: 8 },
  planHeader: { alignItems: 'center', gap: 8, marginBottom: 6 },
  planBadge: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: '#FAF5FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTitle: { fontSize: 14.5, fontWeight: '800' },
  planSummary: { fontSize: 12.5, lineHeight: 19, marginBottom: 12 },
  specsGrid: { flexWrap: 'wrap', gap: 8 },
  specBox: {
    width: '48.5%',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
  },
  specLbl: { fontSize: 11, marginBottom: 2 },
  specVal: { fontSize: 13, fontWeight: '800' },
  citiesLine: { fontSize: 12.5, marginTop: 10, lineHeight: 19 },
  copyBox: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  copyHeader: { alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  copyTitle: { fontSize: 12, fontWeight: '800' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontSize: 12.5, lineHeight: 19 },
  tipRow: { alignItems: 'center', gap: 8 },
  tipText: { fontSize: 12, lineHeight: 18 },
  urlInput: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 13,
  },
  costLine: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  secondaryBtn: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '800' },
  primaryBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: '#0F172A', fontSize: 14, fontWeight: '900' },
});
