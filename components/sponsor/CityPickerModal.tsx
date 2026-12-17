import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Pressable,
  GestureResponderEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Line, Rect, G, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useLanguageStore } from '@/store/languageStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export interface CityOption {
  id: string;
  ku: string;
  en: string;
  ar: string;
  /** Coordinates on 300x260 SVG map (optional for non-pinned presets) */
  mapX?: number;
  mapY?: number;
}

export const SPONSOR_CITIES: CityOption[] = [
  { id: 'all_iraq', ku: 'هەموو عێراق', en: 'All Iraq', ar: 'كل العراق' },
  { id: 'erbil', ku: 'هەولێر', en: 'Erbil', ar: 'أربيل', mapX: 138, mapY: 62 },
  { id: 'sulaymaniyah', ku: 'سلێمانی', en: 'Sulaymaniyah', ar: 'السليمانية', mapX: 176, mapY: 88 },
  { id: 'duhok', ku: 'دهۆک', en: 'Duhok', ar: 'دهوك', mapX: 108, mapY: 36 },
  { id: 'halabja', ku: 'هەڵەبجە', en: 'Halabja', ar: 'حلبجة', mapX: 194, mapY: 102 },
  { id: 'kirkuk', ku: 'کەرکوک', en: 'Kirkuk', ar: 'كركوك', mapX: 146, mapY: 96 },
  { id: 'zakho', ku: 'زاخۆ', en: 'Zakho', ar: 'زاخو', mapX: 92, mapY: 26 },
  { id: 'soran', ku: 'سۆران', en: 'Soran', ar: 'سوران', mapX: 158, mapY: 46 },
  { id: 'ranya', ku: 'ڕانیە', en: 'Ranya', ar: 'رانية', mapX: 168, mapY: 68 },
  { id: 'kalar', ku: 'کەلار', en: 'Kalar', ar: 'كلار', mapX: 172, mapY: 118 },
  { id: 'chamchamal', ku: 'چەمچەماڵ', en: 'Chamchamal', ar: 'جمجمال', mapX: 160, mapY: 94 },
  { id: 'akre', ku: 'ئاکرێ', en: 'Akre', ar: 'عقرة', mapX: 126, mapY: 44 },
  { id: 'mosul', ku: 'مووسڵ', en: 'Mosul', ar: 'الموصل', mapX: 106, mapY: 64 },
  { id: 'baghdad', ku: 'بەغدا', en: 'Baghdad', ar: 'بغداد', mapX: 150, mapY: 154 },
  { id: 'karbala', ku: 'کەربەلا', en: 'Karbala', ar: 'كربلاء', mapX: 138, mapY: 174 },
  { id: 'najaf', ku: 'نەجەف', en: 'Najaf', ar: 'النجف', mapX: 142, mapY: 190 },
  { id: 'basra', ku: 'بەسڕە', en: 'Basra', ar: 'البصرة', mapX: 218, mapY: 226 },
];

const RADIUS_OPTIONS = ['10 km', '25 km', '50 km', 'Full City'];

export function getCityLabel(id: string, lang: string | null): string {
  const found = SPONSOR_CITIES.find((c) => c.id === id);
  if (found) {
    return lang === 'ar' ? found.ar : lang === 'ku' ? found.ku : found.en;
  }
  return id;
}

interface Props {
  visible: boolean;
  selectedCities: string[];
  onChange: (next: string[]) => void;
  onClose: () => void;
}

export function CityPickerModal({ visible, selectedCities, onChange, onClose }: Props) {
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const [search, setSearch] = useState('');
  const [mapLayout, setMapLayout] = useState({ width: 300, height: 220 });
  const [customPin, setCustomPin] = useState<{ x: number; y: number; nearest: CityOption } | null>(null);
  const [radius, setRadius] = useState<string>('25 km');

  const filteredCities = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SPONSOR_CITIES;
    return SPONSOR_CITIES.filter(
      (c) =>
        c.ku.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        c.ar.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
  }, [search]);

  const toggleCity = (cityId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (cityId === 'all_iraq') {
      onChange(['all_iraq']);
      return;
    }
    const withoutAll = selectedCities.filter((c) => c !== 'all_iraq');
    if (withoutAll.includes(cityId)) {
      const next = withoutAll.filter((c) => c !== cityId);
      onChange(next.length > 0 ? next : ['all_iraq']);
    } else {
      onChange([...withoutAll, cityId]);
    }
  };

  const addCustomLocation = (label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const withoutAll = selectedCities.filter((c) => c !== 'all_iraq');
    if (!withoutAll.includes(trimmed)) {
      onChange([...withoutAll, trimmed]);
    }
    setSearch('');
  };

  const handleMapTap = (e: GestureResponderEvent) => {
    if (mapLayout.width <= 0 || mapLayout.height <= 0) return;
    const { locationX, locationY } = e.nativeEvent;
    const svgX = (locationX / mapLayout.width) * 300;
    const svgY = (locationY / mapLayout.height) * 250;

    // Find nearest pinned city
    const pinned = SPONSOR_CITIES.filter((c) => c.mapX !== undefined && c.mapY !== undefined);
    let nearest = pinned[0];
    let bestDist = Infinity;
    for (const c of pinned) {
      const dx = (c.mapX || 0) - svgX;
      const dy = (c.mapY || 0) - svgY;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) {
        bestDist = d;
        nearest = c;
      }
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCustomPin({ x: svgX, y: svgY, nearest });
  };

  const applyMapPin = () => {
    if (!customPin) return;
    const cityName = getCityLabel(customPin.nearest.id, lang);
    const tag = radius === 'Full City' ? customPin.nearest.id : `${cityName} (${radius})`;
    const withoutAll = selectedCities.filter((c) => c !== 'all_iraq');
    if (!withoutAll.includes(tag)) {
      onChange([...withoutAll, tag]);
    }
    setCustomPin(null);
  };

  const pinnedCities = useMemo(
    () => SPONSOR_CITIES.filter((c) => c.mapX !== undefined && c.mapY !== undefined),
    []
  );

  const hasExactPresetMatch = filteredCities.some(
    (c) =>
      c.ku.toLowerCase() === search.trim().toLowerCase() ||
      c.en.toLowerCase() === search.trim().toLowerCase() ||
      c.ar.toLowerCase() === search.trim().toLowerCase()
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.title,
                  { color: colors.black, textAlign },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {isAr ? 'تحديد المدن والموقع' : isKu ? 'دیاریکردنی شار و شوێن' : 'Select Cities & Map'}
              </Text>
              <Text style={[{ fontSize: 12, color: colors.gray500, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                {isKu ? 'لە نەخشەکە دەستنیشان بکە یان گەڕان بکە' : 'Search or pick directly on the map'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
            >
              <Ionicons name="close" size={20} color={colors.black} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16, gap: 14 }}>
            {/* Search Box */}
            <View
              style={[
                styles.searchBox,
                {
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                  borderColor: isDark ? '#334155' : '#E2E8F0',
                },
              ]}
            >
              <Ionicons name="search" size={18} color={colors.gray400} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder={isAr ? 'ابحث عن مدينة أو منطقة...' : isKu ? 'گەڕان بۆ شار یان ناوچە...' : 'Search city or area...'}
                placeholderTextColor={colors.gray400}
                style={[styles.searchInput, { color: colors.black, textAlign }]}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={colors.gray400} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick custom add when searching non-preset */}
            {search.trim().length > 1 && !hasExactPresetMatch && (
              <TouchableOpacity
                onPress={() => addCustomLocation(search)}
                style={[
                  styles.customAddBtn,
                  {
                    backgroundColor: `${colors.primary}18`,
                    borderColor: colors.primary,
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                  },
                ]}
              >
                <Ionicons name="add-circle" size={18} color={colors.primary} />
                <Text style={[{ fontSize: 13, fontWeight: '700', color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  {isKu ? `زیادکردنی "${search.trim()}"` : `Add "${search.trim()}"`}
                </Text>
              </TouchableOpacity>
            )}

            {/* Interactive SVG Map */}
            <View
              style={[
                styles.mapCard,
                {
                  backgroundColor: isDark ? '#0B1324' : '#EEF2FF',
                  borderColor: isDark ? '#1E293B' : '#C7D2FE',
                },
              ]}
            >
              <View style={[styles.mapTopBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="map" size={15} color={colors.primary} />
                  <Text style={[{ fontSize: 12, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'نەخشەی ئامانج (کرتە لە شوێنەکە بکە)' : 'Interactive Map (Tap to pin)'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => toggleCity('all_iraq')}>
                  <Text style={[{ fontSize: 11.5, fontWeight: '800', color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'هەموو عێراق' : 'All Iraq'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Pressable
                onPress={handleMapTap}
                onLayout={(ev) => {
                  const { width, height } = ev.nativeEvent.layout;
                  setMapLayout({ width, height });
                }}
                style={styles.svgWrap}
              >
                <Svg width="100%" height={220} viewBox="0 0 300 250">
                  {/* Subtle Map Grid */}
                  {[50, 100, 150, 200, 250].map((x) => (
                    <Line
                      key={`vx-${x}`}
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={250}
                      stroke={isDark ? '#1E293B' : '#CBD5E1'}
                      strokeWidth={0.6}
                      strokeDasharray="3,3"
                    />
                  ))}
                  {[50, 100, 150, 200].map((y) => (
                    <Line
                      key={`hy-${y}`}
                      x1={0}
                      y1={y}
                      x2={300}
                      y2={y}
                      stroke={isDark ? '#1E293B' : '#CBD5E1'}
                      strokeWidth={0.6}
                      strokeDasharray="3,3"
                    />
                  ))}

                  {/* Iraq & Kurdistan Geographic Silhouette */}
                  <Path
                    d="M84,22 L120,18 L158,28 L188,52 L202,94 L188,124 L198,162 L236,214 L224,238 L178,228 L136,218 L92,188 L56,144 L66,102 L80,58 Z"
                    fill={isDark ? '#17233B' : '#FFFFFF'}
                    stroke={isDark ? '#334155' : '#94A3B8'}
                    strokeWidth={1.6}
                  />

                  {/* Kurdistan Region subtle highlight */}
                  <Path
                    d="M84,22 L120,18 L158,28 L188,52 L202,94 L180,118 L142,102 L114,68 L80,58 Z"
                    fill={isDark ? '#D4AF3718' : '#D4AF3722'}
                    stroke="#D4AF3766"
                    strokeWidth={1}
                  />

                  {/* City Pins */}
                  {pinnedCities.map((c) => {
                    const active = selectedCities.includes(c.id) || selectedCities.includes('all_iraq');
                    const x = c.mapX || 0;
                    const y = c.mapY || 0;
                    const showLabel = ['erbil', 'sulaymaniyah', 'duhok', 'kirkuk', 'baghdad', 'mosul', 'basra', 'halabja'].includes(c.id);
                    return (
                      <G
                        key={c.id}
                        onPress={() => toggleCity(c.id)}
                      >
                        {active && (
                          <Circle
                            cx={x}
                            cy={y}
                            r={10}
                            fill={`${colors.primary}33`}
                          />
                        )}
                        <Circle
                          cx={x}
                          cy={y}
                          r={active ? 5 : 3.6}
                          fill={active ? colors.primary : (isDark ? '#64748B' : '#475569')}
                          stroke={isDark ? '#0F172A' : '#FFFFFF'}
                          strokeWidth={1.2}
                        />
                        {showLabel && (
                          <SvgText
                            x={x}
                            y={y - 8}
                            fontSize={8.5}
                            fontWeight="700"
                            fill={active ? colors.primary : (isDark ? '#CBD5E1' : '#334155')}
                            textAnchor="middle"
                          >
                            {getCityLabel(c.id, lang)}
                          </SvgText>
                        )}
                      </G>
                    );
                  })}

                  {/* Custom Dropped Pin */}
                  {customPin && (
                    <G>
                      <Circle cx={customPin.x} cy={customPin.y} r={18} fill="#10B98126" stroke="#10B981" strokeWidth={1.2} strokeDasharray="3,2" />
                      <Circle cx={customPin.x} cy={customPin.y} r={5.5} fill="#10B981" stroke="#FFFFFF" strokeWidth={1.5} />
                    </G>
                  )}
                </Svg>
              </Pressable>

              {/* Radius Picker when user taps on map */}
              {customPin && (
                <View style={[styles.pinBanner, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: '#10B981' }]}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      📍 {getCityLabel(customPin.nearest.id, lang)}
                    </Text>
                    <TouchableOpacity onPress={applyMapPin} style={[styles.pinConfirmBtn, { backgroundColor: '#10B981' }]}>
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
                        {isKu ? 'زیادکردن' : 'Pin'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 6, marginTop: 8 }}>
                    {RADIUS_OPTIONS.map((r) => {
                      const act = radius === r;
                      return (
                        <TouchableOpacity
                          key={r}
                          onPress={() => setRadius(r)}
                          style={[
                            styles.radiusChip,
                            {
                              backgroundColor: act ? '#10B98122' : 'transparent',
                              borderColor: act ? '#10B981' : (isDark ? '#334155' : '#CBD5E1'),
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: act ? '#10B981' : colors.gray500 }}>
                            {r === 'Full City' ? (isKu ? 'هەموو شار' : 'Full') : r}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* Preset Cities List */}
            <View>
              <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.gray500, marginBottom: 8, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'شارە نموونەییەکان' : 'Preset Cities'}
              </Text>
              <View style={[styles.chipsGrid, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                {filteredCities.map((c) => {
                  const active = selectedCities.includes(c.id);
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => toggleCity(c.id)}
                      style={[
                        styles.cityChip,
                        {
                          backgroundColor: active ? colors.primary : (isDark ? '#1E293B' : '#F8FAFC'),
                          borderColor: active ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                          flexDirection: isRTL ? 'row-reverse' : 'row',
                        },
                      ]}
                    >
                      {active && <Ionicons name="checkmark-circle" size={14} color="#0F172A" />}
                      <Text
                        style={[
                          { fontSize: 12.5, fontWeight: '700', color: active ? '#0F172A' : colors.black },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT },
                        ]}
                      >
                        {isAr ? c.ar : isKu ? c.ku : c.en}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          {/* Footer Confirm */}
          <View style={[styles.footer, { borderTopColor: isDark ? '#1E293B' : '#E2E8F0' }]}>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.confirmBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={[{ fontSize: 15, fontWeight: '800', color: '#0F172A' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? `پەسەندکردن (${selectedCities.length})` : `Confirm (${selectedCities.length})`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    padding: 18,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: { fontSize: 16, fontWeight: '800' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13.5 },
  customAddBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  mapCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
  },
  mapTopBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 4,
  },
  svgWrap: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    overflow: 'hidden',
  },
  pinBanner: {
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  pinConfirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  radiusChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipsGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  cityChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    gap: 5,
  },
  footer: {
    paddingTop: 12,
    borderTopWidth: 1,
  },
  confirmBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
