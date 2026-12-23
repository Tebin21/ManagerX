import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';
import Constants from 'expo-constants';

import { AppHeader } from '@/components/common/AppHeader';
import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useResponsive } from '@/hooks/useResponsive';
import { doc, getFirebaseFirestore, setDoc } from '@/lib/firebase';
import { useRTL } from '@/lib/rtl';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';
import { useAuthStore } from '@/store/authStore';
import { useBusinessStore } from '@/store/businessStore';
import { useLanguageStore } from '@/store/languageStore';

type FeedbackCategory = 'suggestion' | 'bug' | 'praise' | 'general';

export default function FeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const user = useAuthStore((s) => s.user);
  const businessName = useBusinessStore((s) => s.name || '');

  const [category, setCategory] = useState<FeedbackCategory>('suggestion');
  const [rating, setRating] = useState<number>(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [screenshot, setScreenshot] = useState<{ uri: string; dataUrl: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedDone, setSubmittedDone] = useState(false);

  const handlePickScreenshot = async () => {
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
        quality: 0.25,
        base64: true,
      });
      if (!res.canceled && res.assets[0]) {
        const asset = res.assets[0];
        let b64 = asset.base64 || '';
        if (!b64 && asset.uri) {
          b64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' });
        }
        if (b64) {
          if (b64.length > 900_000) {
            Alert.alert(
              isKu ? 'قەبارەی وێنە گەورەیە' : 'Image Too Large',
              isKu ? 'تکایە وێنەیەکی بچووکتر هەڵبژێرە.' : 'Please pick a smaller image.',
            );
            return;
          }
          setScreenshot({ uri: asset.uri, dataUrl: `data:image/jpeg;base64,${b64}` });
          Haptics.selectionAsync().catch(() => {});
        }
      }
    } catch {
      Alert.alert(isKu ? 'هەڵە' : 'Error', isKu ? 'نەتوانرا وێنە هەڵبژێردرێت.' : 'Could not pick image.');
    }
  };

  const onPrimaryText =
    colors.primary.toLowerCase() === '#d4af37' || colors.primary.toLowerCase() === '#f59e0b'
      ? '#0F172A'
      : '#FFFFFF';

  const categories: Array<{
    id: FeedbackCategory;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    label: string;
  }> = [
    {
      id: 'suggestion',
      icon: 'bulb-outline',
      color: '#F59E0B',
      label: isAr ? 'اقتراح ميزة' : isKu ? 'پێشنیار' : 'Suggestion',
    },
    {
      id: 'bug',
      icon: 'bug-outline',
      color: '#EF4444',
      label: isAr ? 'إبلاغ عن مشكلة' : isKu ? 'کێشە / هەڵە' : 'Bug Report',
    },
    {
      id: 'praise',
      icon: 'heart-outline',
      color: '#10B981',
      label: isAr ? 'إعجاب وتقييم' : isKu ? 'دەستخۆشی' : 'Praise',
    },
    {
      id: 'general',
      icon: 'chatbubble-ellipses-outline',
      color: '#3B82F6',
      label: isAr ? 'ملاحظة عامة' : isKu ? 'گشتی' : 'General',
    },
  ];

  const handleSubmit = async () => {
    const cleanMsg = message.trim();
    if (!cleanMsg) {
      Alert.alert(
        isAr ? 'تنبيه' : isKu ? 'تکایە بنووسە' : 'Required',
        isAr
          ? 'يرجى كتابة ملاحظتك أو اقتراحك أولاً.'
          : isKu
          ? 'تکایە سەرەتا پێشنیار یان تێبینییەکەت بنووسە.'
          : 'Please write your feedback or suggestion first.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const db = getFirebaseFirestore();
      const id = `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const nowIso = new Date().toISOString();
      const appVersion = Constants.expoConfig?.version || '1.0.3';

      await setDoc(doc(db, 'user_feedbacks', id), {
        id,
        category,
        rating,
        subject: subject.trim(),
        message: cleanMsg,
        screenshotUrl: screenshot?.dataUrl || '',
        userEmail: user?.email || '',
        userName: user?.displayName || '',
        userId: user?.id || '',
        businessName,
        platform: Platform.OS,
        appVersion,
        language: lang,
        status: 'new',
        createdAt: nowIso,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setSubject('');
      setMessage('');
      setScreenshot(null);
      setSubmittedDone(true);
    } catch (e: unknown) {
      Alert.alert(
        isKu ? 'هەڵە' : 'Error',
        e instanceof Error
          ? e.message
          : isKu
          ? 'نەتوانرا فیدباکەکە بنێردرێت، تکایە دواتر هەوڵ بدەرەوە.'
          : 'Could not send feedback. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'الملاحظات والاقتراحات' : isKu ? 'فیدباک و پێشنیار' : 'Feedback & Suggestions'}
        showBack
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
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
          {/* Hero Banner */}
          <LinearGradient
            colors={isDark ? ['#1E293B', '#0F172A'] : ['#1E293B', '#111827']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroCard}
          >
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.heroIconBox}>
                <Ionicons name="chatbox-ellipses" size={24} color="#D4AF37" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.heroTitle, { textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr
                    ? 'رأيك يهمنا لتطوير فروشيار'
                    : isKu
                    ? 'بۆچوون و پێشنیارەکانت بۆ فرۆشیار بنێرە'
                    : 'Share Your Feedback & Ideas'}
                </Text>
                <Text style={[styles.heroSub, { textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                  {isAr
                    ? 'تصل رسالتك مباشرة إلى إدارة التطبيق'
                    : isKu
                    ? 'پەیامەکەت ڕاستەوخۆ دەگاتە بەڕێوەبەرایەتی فرۆشیار'
                    : 'Your message goes directly to the Froshiar team'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {submittedDone ? (
            <View style={[styles.successCard, { backgroundColor: colors.white, borderColor: '#10B98155' }]}>
              <View style={styles.successIconWrap}>
                <Ionicons name="checkmark-circle" size={44} color="#10B981" />
              </View>
              <Text style={[styles.successTitle, { color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'شكراً لك! تم إرسال ملاحظتك' : isKu ? 'سوپاس! فیدباکەکەت بە سەرکەوتوویی نێردرا' : 'Thank You! Feedback Sent'}
              </Text>
              <Text style={[styles.successDesc, { color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isAr
                  ? 'سيتم مراجعة اقتراحك من قبل فريقنا في أقرب وقت.'
                  : isKu
                  ? 'پێشنیارەکەت گەیشتە تیمی ئێمە و بە زووترین کات سەیری دەکرێت.'
                  : 'Our team has received your feedback and will review it shortly.'}
              </Text>

              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 10, width: '100%', marginTop: 6 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setSubmittedDone(false)}
                  style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'ناردنی فیدباکی تر' : 'Send Another'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => router.back()}
                  style={[styles.secondaryBtn, { flex: 1, borderColor: colors.gray300 }]}
                >
                  <Text style={[{ fontSize: 14, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'گەڕانەوە' : 'Back'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              {/* Category Selection */}
              <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
                <Text style={[styles.sectionTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'نوع الملاحظة' : isKu ? 'جۆری فیدباک' : 'Feedback Type'}
                </Text>
                <View style={[styles.catGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  {categories.map((cat) => {
                    const selected = category === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        activeOpacity={0.82}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setCategory(cat.id);
                        }}
                        style={[
                          styles.catPill,
                          {
                            backgroundColor: selected
                              ? `${cat.color}1F`
                              : isDark
                              ? '#0F172A'
                              : '#F8FAFC',
                            borderColor: selected ? cat.color : colors.gray200,
                          },
                        ]}
                      >
                        <Ionicons name={cat.icon} size={17} color={selected ? cat.color : colors.gray500} />
                        <Text
                          numberOfLines={1}
                          style={[
                            {
                              fontSize: 12.5,
                              fontWeight: '700',
                              color: selected ? cat.color : colors.black,
                            },
                            isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Star Rating */}
              <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
                <Text style={[styles.sectionTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'تقييمك للتطبيق' : isKu ? 'هەڵسەنگاندنت بۆ ئەپەکە' : 'Rate Your Experience'}
                </Text>
                <View style={[styles.starsRow, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      activeOpacity={0.75}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setRating(star);
                      }}
                      style={styles.starBtn}
                    >
                      <Ionicons
                        name={star <= rating ? 'star' : 'star-outline'}
                        size={30}
                        color={star <= rating ? '#F59E0B' : colors.gray400}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Subject & Message */}
              <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.gray200 }]}>
                <Text style={[styles.sectionTitle, { color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isAr ? 'تفاصيل الرسالة' : isKu ? 'ناوەڕۆکی پێشنیار یان فیدباک' : 'Your Message'}
                </Text>

                <TextInput
                  value={subject}
                  onChangeText={setSubject}
                  placeholder={isAr ? 'عنوان مختصر (اختياري)' : isKu ? 'سەردێڕێکی کورت (ئارەزوومەندانە)' : 'Short title (optional)'}
                  placeholderTextColor={colors.gray400}
                  style={[
                    styles.input,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: colors.gray200,
                      color: colors.black,
                      textAlign,
                    },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                  ]}
                />

                <TextInput
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  placeholder={
                    isAr
                      ? 'اكتب رأيك أو اقتراحك أو المشكلة بالتفصيل هنا...'
                      : isKu
                      ? 'پێشنیار، بۆچوون یان کێشەکەت لێرە بە وردی بنووسە...'
                      : 'Write your feedback, idea, or issue in detail here...'
                  }
                  placeholderTextColor={colors.gray400}
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                      borderColor: colors.gray200,
                      color: colors.black,
                      textAlign,
                    },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                  ]}
                />

                {/* Optional Screenshot Attachment */}
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handlePickScreenshot}
                    style={[
                      styles.attachBtn,
                      {
                        backgroundColor: isDark ? '#0F172A' : '#F8FAFC',
                        borderColor: screenshot ? colors.primary : colors.gray200,
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                      },
                    ]}
                  >
                    <Ionicons name="image-outline" size={18} color={colors.primary} />
                    <Text style={[{ fontSize: 12.5, fontWeight: '700', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      {screenshot
                        ? isKu ? 'گۆڕینی سکرینشۆت' : 'Change Screenshot'
                        : isAr ? 'إرفاق صورة للشاشة (اختياري)' : isKu ? 'ناردنی سکرینشۆتی کێشە (ئیختیاری)' : 'Attach Screenshot (Optional)'}
                    </Text>
                  </TouchableOpacity>

                  {screenshot && (
                    <View style={styles.thumbWrap}>
                      <Image source={{ uri: screenshot.uri }} style={styles.thumbImg} resizeMode="cover" />
                      <TouchableOpacity
                        onPress={() => setScreenshot(null)}
                        style={styles.thumbRemove}
                        hitSlop={6}
                      >
                        <Ionicons name="close-circle" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>

                <TouchableOpacity
                  activeOpacity={0.88}
                  disabled={submitting}
                  onPress={handleSubmit}
                  style={[
                    styles.primaryBtn,
                    {
                      backgroundColor: colors.primary,
                      opacity: submitting ? 0.75 : 1,
                      marginTop: 4,
                    },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color={onPrimaryText} />
                  ) : (
                    <Ionicons name="paper-plane" size={18} color={onPrimaryText} />
                  )}
                  <Text style={[styles.primaryBtnText, { color: onPrimaryText }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {submitting
                      ? isKu
                        ? 'دەنێردرێت...'
                        : 'Sending...'
                      : isAr
                      ? 'إرسال الملاحظة'
                      : isKu
                      ? 'ناردنی فیدباک'
                      : 'Send Feedback'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollBody: { padding: 16, gap: 14 },
  heroCard: {
    borderRadius: 22,
    padding: 18,
  },
  heroIconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 16.5, fontWeight: '900', color: '#FFFFFF' },
  heroSub: { fontSize: 12.5, color: '#CBD5E1', marginTop: 3 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  sectionTitle: { fontSize: 14.5, fontWeight: '800' },
  catGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1.2,
  },
  starsRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  starBtn: {
    padding: 4,
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 13.5,
  },
  textArea: {
    minHeight: 130,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 13.5,
    lineHeight: 21,
    textAlignVertical: 'top',
  },
  attachBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumbImg: {
    width: 44,
    height: 44,
    borderRadius: 10,
  },
  thumbRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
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
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  successIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#10B98118',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: 17, fontWeight: '900', textAlign: 'center' },
  successDesc: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
