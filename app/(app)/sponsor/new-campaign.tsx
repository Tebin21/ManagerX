import React, { useEffect, useState, useMemo } from 'react';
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
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { TopUpModal } from '@/components/sponsor/TopUpModal';
import { getCityLabel } from '@/components/sponsor/CityPickerModal';
import { AgeRangeSlider } from '@/components/sponsor/AgeRangeSlider';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { calculateSponsorFee, getSponsorFeePercent, submitSponsorCampaign } from '@/lib/sponsor/sponsorService';
import { estimateSponsorForecast, formatForecastRange } from '@/lib/sponsor/estimateResults';
import type { SponsorMessageChannel, SponsorObjective, SponsorPlatform } from '@/lib/sponsor/types';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { fmtIQD } from '@/utils/formatters';

const PLATFORMS: Array<{
  id: SponsorPlatform;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  isCombo?: boolean;
}> = [
  { id: 'tiktok', icon: 'logo-tiktok', color: '#EC4899' },
  { id: 'instagram', icon: 'logo-instagram', color: '#E1306C' },
  { id: 'facebook_instagram', icon: 'logo-facebook', color: '#8B5CF6', isCombo: true },
  { id: 'facebook', icon: 'logo-facebook', color: '#1877F2' },
  { id: 'youtube', icon: 'logo-youtube', color: '#EF4444' },
];

const MIN_BUDGET_USD = 5;
const MAX_BUDGET_USD = 150;
const MIN_DURATION_DAYS = 1;
const MAX_DURATION_DAYS = 40;

export default function NewSponsorCampaignScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const businessName = useBusinessStore((s) => s.name);
  const { settings, wallet, draftTargetCities: selectedCities, draftAiCampaign, setDraftAiCampaign } = useSponsorStore();

  const [platform, setPlatform] = useState<SponsorPlatform>('tiktok');
  const [objective, setObjective] = useState<SponsorObjective>('views');
  const [messageChannel, setMessageChannel] = useState<SponsorMessageChannel>('instagram');
  const [postUrl, setPostUrl] = useState('');
  const [sparkCode, setSparkCode] = useState('');
  const [minAge, setMinAge] = useState(18);
  const [maxAge, setMaxAge] = useState(45);
  const [ageSliderDragging, setAgeSliderDragging] = useState(false);
  const [gender, setGender] = useState<'all' | 'male' | 'female'>('all');
  const [budgetText, setBudgetText] = useState('25');
  const [durationDays, setDurationDays] = useState(5);

  useEffect(() => {
    if (!draftAiCampaign) return;
    setPlatform(draftAiCampaign.platform);
    setObjective(draftAiCampaign.objective);
    if (draftAiCampaign.messageChannel) {
      setMessageChannel(draftAiCampaign.messageChannel);
    }
    setMinAge(draftAiCampaign.minAge);
    setMaxAge(draftAiCampaign.maxAge);
    setGender(draftAiCampaign.gender);
    setBudgetText(String(draftAiCampaign.budgetUSD));
    setDurationDays(draftAiCampaign.durationDays);
    if (draftAiCampaign.postUrl) setPostUrl(draftAiCampaign.postUrl);
    if (draftAiCampaign.sparkCode) setSparkCode(draftAiCampaign.sparkCode);
    setDraftAiCampaign(null);
  }, [draftAiCampaign, setDraftAiCampaign]);

  const adjustBudget = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cur = parseInt(budgetText, 10) || MIN_BUDGET_USD;
    const next = Math.max(MIN_BUDGET_USD, Math.min(MAX_BUDGET_USD, cur + delta));
    setBudgetText(String(next));
  };

  const adjustDuration = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setDurationDays((prev) => Math.max(MIN_DURATION_DAYS, Math.min(MAX_DURATION_DAYS, prev + delta)));
  };
  const [submitting, setSubmitting] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [copiedPartnerId, setCopiedPartnerId] = useState(false);

  const rate = settings.exchangeRateIQD > 0 ? settings.exchangeRateIQD : 1310;
  const budgetUSD = Math.max(0, parseFloat(budgetText) || 0);
  const feePercent = getSponsorFeePercent(budgetUSD);
  const feeUSD = useMemo(() => calculateSponsorFee(budgetUSD, settings), [budgetUSD, settings]);
  const totalUSD = Number((budgetUSD + feeUSD).toFixed(2));
  const totalIQD = Math.round(totalUSD * rate);
  const balanceIQD = wallet.balanceIQD ?? Math.round(wallet.balanceUSD * rate);
  const hasEnoughBalance = balanceIQD >= totalIQD;

  const forecast = useMemo(
    () =>
      estimateSponsorForecast({
        platform,
        objective,
        budgetUSD,
        durationDays,
        minAge,
        maxAge,
        gender,
        citiesCount: selectedCities.length,
      }),
    [platform, objective, budgetUSD, durationDays, minAge, maxAge, gender, selectedCities.length],
  );

  const objectivesByPlatform = useMemo<
    Record<
      SponsorPlatform,
      Array<{ id: SponsorObjective; label: string; icon: keyof typeof Ionicons.glyphMap; color: string; recommended?: boolean }>
    >
  >(
    () => ({
      tiktok: [
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'eye-outline', color: '#EC4899', recommended: true },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'کارلێک' : 'Engage', icon: 'heart-outline', color: '#F43F5E', recommended: true },
        { id: 'followers', label: isAr ? 'متابعين' : isKu ? 'فۆڵۆو' : 'Followers', icon: 'person-add-outline', color: '#8B5CF6' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981' },
      ],
      instagram: [
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'ئەکتیڤ' : 'Active', icon: 'heart-outline', color: '#F43F5E' },
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'ڤیو' : 'Views', icon: 'play-circle-outline', color: '#E1306C' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981', recommended: true },
        { id: 'profile_visits', label: isAr ? 'زيارة الملف' : isKu ? 'سەردانی پرۆفایل' : 'Profile Visits', icon: 'person-circle-outline', color: '#8B5CF6', recommended: true },
      ],
      facebook_instagram: [
        { id: 'page_likes', label: isAr ? 'إعجابات الصفحة' : isKu ? 'لایکی پەیج' : 'Page Likes', icon: 'thumbs-up-outline', color: '#1877F2' },
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'ڤیو' : 'Views', icon: 'eye-outline', color: '#EC4899', recommended: true },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981', recommended: true },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'ئەکتیڤ' : 'Active', icon: 'heart-outline', color: '#8B5CF6' },
      ],
      facebook: [
        { id: 'page_likes', label: isAr ? 'إعجابات الصفحة' : isKu ? 'لایکی پەیج' : 'Page Likes', icon: 'thumbs-up-outline', color: '#1877F2' },
        { id: 'messages', label: isAr ? 'رسائل' : isKu ? 'نامە' : 'Messages', icon: 'chatbubble-ellipses-outline', color: '#10B981', recommended: true },
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'ڤیو' : 'Views', icon: 'eye-outline', color: '#6366F1', recommended: true },
        { id: 'engagement', label: isAr ? 'تفاعل' : isKu ? 'ئەکتیڤ' : 'Active', icon: 'heart-outline', color: '#3B82F6' },
      ],
      youtube: [
        { id: 'views', label: isAr ? 'مشاهدات' : isKu ? 'بینەر' : 'Views', icon: 'play-circle-outline', color: '#EF4444' },
        { id: 'reach', label: isAr ? 'وصول' : isKu ? 'گەیشتن' : 'Reach', icon: 'megaphone-outline', color: '#F97316' },
        { id: 'subscribers', label: isAr ? 'مشتركين' : isKu ? 'سەبسکرایب' : 'Subs', icon: 'person-add-outline', color: '#EC4899' },
        { id: 'traffic', label: isAr ? 'زيارات' : isKu ? 'سەردان' : 'Traffic', icon: 'link-outline', color: '#3B82F6' },
      ],
    }),
    [isAr, isKu]
  );

  const objectives = objectivesByPlatform[platform];

  const handleSelectPlatform = (nextPlatform: SponsorPlatform) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPlatform(nextPlatform);
    const list = objectivesByPlatform[nextPlatform];
    if (!list.some((o) => o.id === objective)) {
      setObjective(list[0].id);
    }
  };

  const selectedCitiesSummary = useMemo(() => {
    if (selectedCities.length === 0) {
      return isAr ? 'اختر المدينة أو المنطقة' : isKu ? 'شار یان شوێن هەڵبژێرە' : 'Select city or area';
    }
    return selectedCities.map((id) => getCityLabel(id, lang)).join('، ');
  }, [selectedCities, lang, isAr, isKu]);

  const handleSubmit = async () => {
    if (!user?.email) {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'تکایە سەرەتا بچۆ ژوورەوە.' : 'Please sign in first.');
      return;
    }
    if (!postUrl.trim() || !postUrl.trim().startsWith('http')) {
      Alert.alert(
        isKu ? 'لینک پێویستە' : 'Link Required',
        isKu ? 'تکایە لینکی تەواوی پۆست یان ڤیدیۆکە بنووسە (بە https دەست پێ بکات).' : 'Please enter a valid post or video URL.'
      );
      return;
    }
    if (selectedCities.length === 0) {
      Alert.alert(
        isKu ? 'شار پێویستە' : 'City Required',
        isKu ? 'تکایە لانیکەم شارێک یان شوێنێک دیاری بکە.' : 'Please select at least one city or location.'
      );
      return;
    }
    if (budgetUSD < MIN_BUDGET_USD || budgetUSD > MAX_BUDGET_USD) {
      Alert.alert(
        isKu ? 'بودجە نادروستە' : 'Invalid Budget',
        isKu
          ? `بودجە دەبێت لە نێوان $${MIN_BUDGET_USD} تا $${MAX_BUDGET_USD} بێت.`
          : `Budget must be between $${MIN_BUDGET_USD} and $${MAX_BUDGET_USD}.`
      );
      return;
    }
    if (!hasEnoughBalance) {
      Alert.alert(
        isKu ? 'باڵانس بەش ناکات' : 'Insufficient Balance',
        isKu ? 'تکایە سەرەتا باڵانس بخەرە سەر ئەکاونتەکەت.' : 'Please top up your balance first.',
        [
          { text: isKu ? 'سەرخستنی باڵانس' : 'Top Up', onPress: () => setTopUpOpen(true) },
          { text: isKu ? 'داخستن' : 'Close', style: 'cancel' },
        ]
      );
      return;
    }

    setSubmitting(true);
    try {
      await submitSponsorCampaign({
        email: user.email,
        businessName: businessName || '',
        platform,
        objective,
        ...(objective === 'messages' ? { messageChannel } : {}),
        postUrl: postUrl.trim(),
        sparkCode: sparkCode.trim(),
        targetCities: selectedCities,
        ageRange: `${minAge} - ${maxAge}`,
        gender,
        notes: '',
        budgetUSD,
        feeUSD,
        exchangeRateIQD: rate,
        durationDays,
      });
      try { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); } catch {}
      Alert.alert(
        isKu ? 'کەمپەین نێردرا' : 'Campaign Submitted',
        isKu ? 'کەمپەینەکەت نێردرا و پارەکە لە باڵانس بڕدرا.' : 'Your campaign has been submitted for review.',
        [{ text: isKu ? 'باشە' : 'OK', onPress: () => router.replace('/(app)/sponsor/history' as never) }]
      );
    } catch (err: any) {
      const msg = err?.message === 'INSUFFICIENT_BALANCE'
        ? (isKu ? 'باڵانسی ئەکاونتەکەت بەش ناکات.' : 'Insufficient wallet balance.')
        : (isKu ? 'نەتوانرا کەمپەین بنێردرێت.' : 'Could not submit campaign.');
      Alert.alert(isKu ? 'هەڵە' : 'Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'إنشاء إعلان جديد' : isKu ? 'دروستکردنی سپۆنسەر' : 'New Sponsor Ad'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        scrollEnabled={!ageSliderDragging}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}
      >
        {/* Platform Selector */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'اختر المنصة' : isKu ? 'پلاتفۆرم هەڵبژێرە' : 'Select Platform'}
          </Text>
          <View style={[styles.platformRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {PLATFORMS.map((p) => {
              const active = platform === p.id;
              return (
                <TouchableOpacity
                  key={p.id}
                  activeOpacity={0.8}
                  onPress={() => handleSelectPlatform(p.id)}
                  style={[
                    styles.platformIconBtn,
                    p.isCombo && { flex: 1.5 },
                    {
                      backgroundColor: active ? `${p.color}22` : (isDark ? '#1E293B' : '#F8FAFC'),
                      borderColor: active ? p.color : (isDark ? '#334155' : '#E2E8F0'),
                    },
                  ]}
                >
                  {p.isCombo ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Ionicons name="logo-facebook" size={20} color="#1877F2" />
                      <Text style={{ fontSize: 12, fontWeight: '900', color: active ? '#8B5CF6' : colors.gray400 }}>
                        &
                      </Text>
                      <Ionicons name="logo-instagram" size={20} color="#E1306C" />
                    </View>
                  ) : (
                    <Ionicons name={p.icon} size={22} color={p.color} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.secTitle, { color: colors.black, textAlign, marginTop: 16 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'هدف الإعلان' : isKu ? 'ئامانجی سپۆنسەر' : 'Campaign Objective'}
          </Text>
          <View style={[styles.objectiveGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {objectives.map((o) => {
              const active = objective === o.id;
              return (
                <TouchableOpacity
                  key={o.id}
                  activeOpacity={0.82}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setObjective(o.id);
                  }}
                  style={[
                    styles.objectiveSquare,
                    {
                      backgroundColor: active
                        ? `${o.color}1C`
                        : o.recommended
                        ? (isDark ? '#251B2E' : '#FFFBEB')
                        : (isDark ? '#1E293B' : '#F8FAFC'),
                      borderColor: active
                        ? o.color
                        : o.recommended
                        ? 'rgba(212, 175, 55, 0.55)'
                        : (isDark ? '#334155' : '#E2E8F0'),
                    },
                  ]}
                >
                  {o.recommended && (
                    <View
                      style={{
                        position: 'absolute',
                        top: -7,
                        paddingHorizontal: 6,
                        paddingVertical: 1.5,
                        borderRadius: 999,
                        backgroundColor: '#D4AF37',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 2,
                      }}
                    >
                      <Ionicons name="star" size={8} color="#0F172A" />
                      <Text
                        style={[
                          { fontSize: 8.5, fontWeight: '900', color: '#0F172A' },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                        ]}
                      >
                        {isAr ? 'الأفضل' : isKu ? 'باشترین' : 'Best'}
                      </Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.objectiveIconCircle,
                      { backgroundColor: active ? `${o.color}2C` : (isDark ? '#0F172A' : '#E2E8F0') },
                    ]}
                  >
                    <Ionicons name={o.icon} size={18} color={active ? o.color : colors.gray500} />
                  </View>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                    style={[
                      { fontSize: 11, fontWeight: '700', color: active ? colors.black : colors.gray500, textAlign: 'center', width: '100%' },
                      isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                    ]}
                  >
                    {o.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {objective === 'messages' && (
            <View style={{ marginTop: 12 }}>
              <Text
                style={[
                  { fontSize: 12, fontWeight: '700', color: colors.gray500, marginBottom: 8, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'وجهة الرسائل' : isKu ? 'نامەکان بچنە کوێ؟' : 'Message Destination'}
              </Text>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 }}>
                {(
                  [
                    {
                      id: 'instagram' as SponsorMessageChannel,
                      label: isAr ? 'إنستغرام' : isKu ? 'ئینستاگرام' : 'Instagram',
                      icon: 'logo-instagram' as const,
                      color: '#E1306C',
                    },
                    {
                      id: 'whatsapp' as SponsorMessageChannel,
                      label: isAr ? 'واتساب' : isKu ? 'واتس ئەپ' : 'WhatsApp',
                      icon: 'logo-whatsapp' as const,
                      color: '#25D366',
                    },
                    {
                      id: 'messenger' as SponsorMessageChannel,
                      label: isAr ? 'ماسنجر' : isKu ? 'مەسنجەر' : 'Messenger',
                      icon: 'chatbubble-outline' as const,
                      color: '#0084FF',
                    },
                  ]
                ).map((ch) => {
                  const active = messageChannel === ch.id;
                  return (
                    <TouchableOpacity
                      key={ch.id}
                      activeOpacity={0.82}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setMessageChannel(ch.id);
                      }}
                      style={[
                        styles.messageChannelBtn,
                        {
                          flexDirection: isRTL ? 'row-reverse' : 'row',
                          backgroundColor: active ? `${ch.color}1C` : (isDark ? '#1E293B' : '#F8FAFC'),
                          borderColor: active ? ch.color : (isDark ? '#334155' : '#E2E8F0'),
                        },
                      ]}
                    >
                      <Ionicons name={ch.icon} size={16} color={active ? ch.color : colors.gray500} />
                      <Text
                        numberOfLines={1}
                        style={[
                          { fontSize: 12, fontWeight: '700', color: active ? colors.black : colors.gray500 },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                        ]}
                      >
                        {ch.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </PremiumCard>

        {/* Post Link & Spark Code */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'رابط المنشور أو الفيديو' : isKu ? 'لینکی پۆست یان ڤیدیۆ' : 'Post or Video Link'}
          </Text>
          <TextInput
            value={postUrl}
            onChangeText={setPostUrl}
            placeholder={
              platform === 'tiktok'
                ? 'https://www.tiktok.com/@...'
                : platform === 'youtube'
                  ? 'https://www.youtube.com/...'
                  : platform === 'facebook'
                    ? 'https://www.facebook.com/...'
                    : 'https://www.instagram.com/...'
            }
            placeholderTextColor={colors.gray400}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={[
              styles.input,
              {
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
                color: colors.black,
                textAlign: 'left',
                writingDirection: 'ltr',
              },
            ]}
          />

          {(platform === 'tiktok' || platform === 'instagram' || platform === 'facebook_instagram') && (
            <>
              <Text
                style={[
                  styles.secTitle,
                  { color: colors.gray500, textAlign, marginTop: 12, fontSize: 12 },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {platform === 'tiktok'
                  ? isAr
                    ? 'كود Spark Ad · اختياري'
                    : isKu
                    ? 'کۆدی Spark Ad · ئارەزوومەندانە'
                    : 'Spark Ad Code (Optional)'
                  : isAr
                  ? 'كود Partnership Ad (إنستغرام) · اختياري'
                  : isKu
                  ? 'کۆدی Partnership Ad (ئینستاگرام) · ئارەزوومەندانە'
                  : 'Partnership Ad Code (Optional)'}
              </Text>
              <TextInput
                value={sparkCode}
                onChangeText={setSparkCode}
                placeholder={platform === 'tiktok' ? '#...' : 'Partnership Ad Code...'}
                placeholderTextColor={colors.gray400}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                    color: colors.black,
                    textAlign: 'left',
                    writingDirection: 'ltr',
                  },
                ]}
              />
            </>
          )}

          {(platform === 'facebook' || platform === 'instagram' || platform === 'facebook_instagram') && (
            <View
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: 'rgba(212, 175, 55, 0.35)',
                backgroundColor: isDark ? '#0B1220' : '#FFFBEB',
                gap: 6,
              }}
            >
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[{ fontSize: 12, fontWeight: '800', color: colors.black, flex: 1, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? 'بۆ سپۆنسەری پارتنەر (ئارەزوومەندانە):' : 'Partner Access ID (Optional):'}
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={async () => {
                    const pid = settings.metaPartnerBusinessId || '416069375474086';
                    await Clipboard.setStringAsync(pid);
                    setCopiedPartnerId(true);
                    Haptics.selectionAsync().catch(() => {});
                    setTimeout(() => setCopiedPartnerId(false), 1800);
                  }}
                  style={{
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: `${colors.primary}20`,
                  }}
                >
                  <Ionicons name={copiedPartnerId ? 'checkmark' : 'copy-outline'} size={13} color={colors.primary} />
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.primary }}>
                    {copiedPartnerId
                      ? (isKu ? 'کۆپی کرا' : 'Copied')
                      : (settings.metaPartnerBusinessId || '416069375474086')}
                  </Text>
                </TouchableOpacity>
              </View>
              <Text style={[{ fontSize: 11, color: colors.gray500, textAlign, lineHeight: 17 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isKu
                  ? 'ئەگەر دەتەوێت ڕیکلامەکە بە ناوی پەیجی خۆتەوە بکرێت، کۆدی Partnership بنێرە یان ئەم Business IDـە وەک Partner زیاد بکە لە Meta Business Suite.'
                  : 'To run ads directly from your Page, enter a Partnership Code above or add this Business ID as a Partner in Meta Business Suite.'}
              </Text>
            </View>
          )}
        </PremiumCard>

        {/* Targeting */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'المدن المستهدفة' : isKu ? 'شارەکان' : 'Target Cities'}
          </Text>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => router.push('/(app)/sponsor/select-cities' as never)}
            style={[
              styles.citySelectorBtn,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.citySelectorIcon, { backgroundColor: `${colors.primary}20` }]}>
              <Ionicons name="location" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={[
                  { fontSize: 13.5, fontWeight: '700', color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {selectedCitiesSummary}
              </Text>
              <Text
                style={[
                  { fontSize: 11.5, color: colors.gray500, textAlign, marginTop: 2 },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                ]}
              >
                {isKu ? 'گەڕان و دیاریکردن لەسەر نەخشە' : 'Search or pick on map'}
              </Text>
            </View>
            <View style={[styles.cityCountPill, { backgroundColor: `${colors.primary}20` }]}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.primary }}>
                {selectedCities.length}
              </Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.gray400} />
          </TouchableOpacity>

          {/* Age Range Dual-Thumb Slider (18 - 70) */}
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.smallLabel, { color: colors.gray500, textAlign }]}>
              {isAr ? 'الفئة العمرية' : isKu ? 'تەمەن' : 'Age Range'}
            </Text>
            <AgeRangeSlider
              min={18}
              max={70}
              low={minAge}
              high={maxAge}
              onChange={(lo, hi) => {
                setMinAge(lo);
                setMaxAge(hi);
              }}
              onDragStateChange={setAgeSliderDragging}
            />
          </View>

          {/* Gender */}
          <View style={{ marginTop: 14 }}>
            <Text style={[styles.smallLabel, { color: colors.gray500, textAlign }]}>
              {isAr ? 'الجنس' : isKu ? 'ڕەگەز' : 'Gender'}
            </Text>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 8 }}>
              {(['all', 'male', 'female'] as const).map((g) => {
                const active = gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    onPress={() => setGender(g)}
                    style={[
                      styles.genderBtn,
                      {
                        backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#F8FAFC'),
                        borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: active ? '#0F172A' : colors.black }}>
                      {g === 'all' ? (isKu ? 'هەموو' : 'All') : g === 'male' ? (isKu ? 'پیاو' : 'Male') : (isKu ? 'ئافرەت' : 'Female')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </PremiumCard>

        {/* Budget & Duration Side-by-Side Circular Gauges */}
        <PremiumCard style={styles.card}>
          <Text style={[styles.secTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? 'بودجە بە دۆلار و ماوە بە ڕۆژ' : 'Budget (USD) & Duration'}
          </Text>

          <View style={[styles.gaugesRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            {/* Budget Circle */}
            <View
              style={[
                styles.gaugePanel,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  {
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: colors.gray500,
                    marginBottom: 8,
                    textAlign: 'center',
                    writingDirection: isRTL ? 'rtl' : 'ltr',
                  },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'الميزانية • $5 إلى $150' : isKu ? 'بودجە • $5 تا $150' : 'Budget • $5 - $150'}
              </Text>

              <View style={styles.gaugeControlsWrap}>
                <View
                  style={[
                    styles.gaugeCircle,
                    {
                      borderColor: colors.primary,
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.primary }}>$</Text>
                    <TextInput
                      value={budgetText}
                      onChangeText={(t) => setBudgetText(t.replace(/[^0-9]/g, '').slice(0, 3))}
                      onBlur={() => {
                        const n = parseInt(budgetText, 10) || MIN_BUDGET_USD;
                        setBudgetText(String(Math.max(MIN_BUDGET_USD, Math.min(MAX_BUDGET_USD, n))));
                      }}
                      keyboardType="number-pad"
                      maxLength={3}
                      style={[styles.gaugeInput, { color: colors.black }]}
                    />
                  </View>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: colors.gray500 }}>USD</Text>
                </View>

                <View style={styles.stepColumn}>
                  <TouchableOpacity
                    onPress={() => adjustBudget(5)}
                    style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                  >
                    <Ionicons name="add" size={15} color={colors.black} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => adjustBudget(-5)}
                    style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                  >
                    <Ionicons name="remove" size={15} color={colors.black} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Duration Circle */}
            <View
              style={[
                styles.gaugePanel,
                {
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  {
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: colors.gray500,
                    marginBottom: 8,
                    textAlign: 'center',
                    writingDirection: isRTL ? 'rtl' : 'ltr',
                  },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'المدة • 1 إلى 40 يوم' : isKu ? 'ماوە • ١ تا ٤٠ ڕۆژ' : 'Duration • 1 - 40d'}
              </Text>

              <View style={styles.gaugeControlsWrap}>
                <View style={styles.stepColumn}>
                  <TouchableOpacity
                    onPress={() => adjustDuration(1)}
                    style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                  >
                    <Ionicons name="add" size={15} color={colors.black} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => adjustDuration(-1)}
                    style={[styles.miniStepBtn, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}
                  >
                    <Ionicons name="remove" size={15} color={colors.black} />
                  </TouchableOpacity>
                </View>

                <View
                  style={[
                    styles.gaugeCircle,
                    {
                      borderColor: '#10B981',
                      backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                    },
                  ]}
                >
                  <TextInput
                    value={String(durationDays)}
                    onChangeText={(t) => {
                      const clean = t.replace(/[^0-9]/g, '').slice(0, 2);
                      if (!clean) {
                        setDurationDays(MIN_DURATION_DAYS);
                        return;
                      }
                      const n = parseInt(clean, 10);
                      setDurationDays(Math.max(MIN_DURATION_DAYS, Math.min(MAX_DURATION_DAYS, n)));
                    }}
                    keyboardType="number-pad"
                    maxLength={2}
                    style={[styles.gaugeInput, { color: colors.black }]}
                  />
                  <Text style={[{ fontSize: 10.5, fontWeight: '700', color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? 'يوم' : isKu ? 'ڕۆژ' : 'Days'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

        </PremiumCard>

        {/* Estimated Results Forecast Table (Calibrated to Meta / TikTok / YouTube & Objective) */}
        <PremiumCard style={styles.card}>
          <View style={[styles.forecastHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
              <View style={styles.forecastBadgeIcon}>
                <Ionicons name="analytics" size={16} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[{ fontSize: 14, fontWeight: '800', color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'النتائج المتوقعة للحملة' : isKu ? 'پێشبینی ئەنجامەکان' : 'Estimated Results'}
                </Text>
                <Text style={[{ fontSize: 11, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr ? forecast.platformSourceAr : isKu ? forecast.platformSourceKu : forecast.platformSourceEn}
                </Text>
              </View>
            </View>
            <View style={styles.dailyPill}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.primary }}>
                ${forecast.dailyBudgetUSD}/{isAr ? 'يوم' : isKu ? 'ڕۆژ' : 'day'}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.forecastTable,
              {
                borderColor: colors.gray200,
                backgroundColor: isDark ? '#0B1220' : '#F8FAFC',
              },
            ]}
          >
            {/* Row 1: Reach */}
            <View style={[styles.forecastRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderBottomColor: colors.gray200 }]}>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={[styles.forecastDot, { backgroundColor: '#06B6D420' }]}>
                  <Ionicons name="people-outline" size={15} color="#06B6D4" />
                </View>
                <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'الوصول المتوقع' : isKu ? 'گەیشتن بە خەڵک (Reach)' : 'Estimated Reach'}
                </Text>
              </View>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#06B6D4' }}>
                {formatForecastRange(forecast.reachMin, forecast.reachMax)}
              </Text>
            </View>

            {/* Row 2: Views */}
            <View style={[styles.forecastRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderBottomColor: colors.gray200 }]}>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={[styles.forecastDot, { backgroundColor: '#EC489920' }]}>
                  <Ionicons name="eye-outline" size={15} color="#EC4899" />
                </View>
                <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'المشاهدات (Views)' : isKu ? 'بینین و ڤیو (Views)' : 'Estimated Views'}
                </Text>
              </View>
              <Text style={{ fontSize: 13.5, fontWeight: '900', color: '#EC4899' }}>
                {formatForecastRange(forecast.viewsMin, forecast.viewsMax)}
              </Text>
            </View>

            {/* Row 3: Primary Objective Result */}
            {objective !== 'views' && objective !== 'reach' && (
              <View style={[styles.forecastRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderBottomWidth: 0 }]}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <View style={[styles.forecastDot, { backgroundColor: `${forecast.primaryColor}20` }]}>
                    <Ionicons name={forecast.primaryIcon as keyof typeof Ionicons.glyphMap} size={15} color={forecast.primaryColor} />
                  </View>
                  <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? forecast.primaryLabelAr : isKu ? forecast.primaryLabelKu : forecast.primaryLabelEn}
                  </Text>
                </View>
                <Text style={{ fontSize: 13.5, fontWeight: '900', color: forecast.primaryColor }}>
                  {formatForecastRange(forecast.primaryMin, forecast.primaryMax)}
                </Text>
              </View>
            )}
          </View>
        </PremiumCard>

        {/* Summary & Submit */}
        <PremiumCard style={styles.card}>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <Text style={{ color: colors.gray500, fontSize: 13 }}>{isKu ? 'بودجەی سپۆنسەر' : 'Ad Budget'}</Text>
            <Text style={{ color: colors.black, fontWeight: '700' }}>${budgetUSD.toFixed(2)}</Text>
          </View>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ color: colors.gray500, fontSize: 13 }}>
                {isKu ? `کرێی خزمەتگوزاری (${feePercent}%)` : `Service Fee (${feePercent}%)`}
              </Text>
              {budgetUSD >= 50 && (
                <View style={{ backgroundColor: '#10B98122', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 }}>
                  <Text style={[{ fontSize: 10.5, fontWeight: '800', color: '#10B981' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isAr ? 'خصم' : isKu ? 'داشکاندن' : 'Discount'}
                  </Text>
                </View>
              )}
            </View>
            <Text style={{ color: colors.black, fontWeight: '700' }}>${feeUSD.toFixed(2)}</Text>
          </View>
          <View style={[styles.sumRow, { flexDirection: isRTL ? 'row-reverse' : 'row', borderTopWidth: 1, borderTopColor: colors.gray200, paddingTop: 10, marginTop: 6 }]}>
            <Text style={[{ color: colors.black, fontSize: 15, fontWeight: '800' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
              {isKu ? 'کۆی گشتی (بڕاو لە دینار)' : 'Total'}
            </Text>
            <View style={{ alignItems: isRTL ? 'flex-start' : 'flex-end' }}>
              <Text style={{ color: colors.primary, fontSize: 18, fontWeight: '900' }}>${totalUSD.toFixed(2)}</Text>
              <Text style={{ color: colors.black, fontSize: 12.5, fontWeight: '800' }}>{fmtIQD(totalIQD)} IQD</Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: hasEnoughBalance ? '#10B981' : '#EF4444', fontWeight: '700', marginTop: 6, textAlign }}>
            {isKu ? `باڵانسی ئێستات: ${fmtIQD(balanceIQD)} IQD` : `Available balance: ${fmtIQD(balanceIQD)} IQD`}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={submitting}
            onPress={handleSubmit}
            style={[styles.submitBtn, { backgroundColor: colors.primary }]}
          >
            {submitting ? (
              <ActivityIndicator color="#0F172A" />
            ) : (
              <Text style={[styles.submitText, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'ناردن و دەستپێکردنی سپۆنسەر' : 'Submit Campaign'}
              </Text>
            )}
          </TouchableOpacity>
        </PremiumCard>
      </ScrollView>

      <TopUpModal visible={topUpOpen} onClose={() => setTopUpOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 40, gap: 12 },
  card: { padding: 16 },
  secTitle: { fontSize: 14, fontWeight: '800', marginBottom: 10 },
  smallLabel: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  gridRow: { flexWrap: 'wrap', gap: 8 },
  platformRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  platformIconBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  objectiveGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  objectiveSquare: {
    width: '22.8%',
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    gap: 6,
  },
  objectiveIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 6,
  },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  citySelectorBtn: {
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 10,
  },
  citySelectorIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  twoCols: { gap: 10 },
  ageStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ageBox: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ageStepBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ageInput: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    paddingVertical: 0,
  },
  genderBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageChannelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  gaugesRow: {
    gap: 10,
  },
  gaugePanel: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  gaugeControlsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stepColumn: {
    flexDirection: 'column',
    gap: 8,
  },
  miniStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeInput: {
    fontSize: 19,
    fontWeight: '900',
    textAlign: 'center',
    minWidth: 34,
    paddingVertical: 0,
  },
  sumRow: {
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  forecastHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  forecastBadgeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dailyPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
  },
  forecastTable: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  forecastRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    gap: 8,
  },
  forecastDot: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    marginTop: 14,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
});
