import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import {
  InteractiveGoogleMap,
  type CustomMapPin,
  type MapCityPin,
} from '@/components/sponsor/InteractiveGoogleMap';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useLanguageStore } from '@/store/languageStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export interface CityOption {
  id: string;
  ku: string;
  en: string;
  ar: string;
  region: 'all' | 'kurdistan' | 'iraq';
  lat?: number;
  lng?: number;
}

export const SPONSOR_CITIES: CityOption[] = [
  { id: 'all_iraq', ku: 'هەموو عێراق', en: 'All Iraq', ar: 'كل العراق', region: 'all' },
  // Kurdistan Cities first
  { id: 'erbil', ku: 'هەولێر', en: 'Erbil', ar: 'أربيل', region: 'kurdistan', lat: 36.1911, lng: 44.0092 },
  { id: 'sulaymaniyah', ku: 'سلێمانی', en: 'Sulaymaniyah', ar: 'السليمانية', region: 'kurdistan', lat: 35.5613, lng: 45.4304 },
  { id: 'duhok', ku: 'دهۆک', en: 'Duhok', ar: 'دهوك', region: 'kurdistan', lat: 36.8669, lng: 42.9885 },
  { id: 'halabja', ku: 'هەڵەبجە', en: 'Halabja', ar: 'حلبجة', region: 'kurdistan', lat: 35.1778, lng: 45.9861 },
  { id: 'kirkuk', ku: 'کەرکوک', en: 'Kirkuk', ar: 'كركوك', region: 'kurdistan', lat: 35.4681, lng: 44.3922 },
  { id: 'zakho', ku: 'زاخۆ', en: 'Zakho', ar: 'زاخو', region: 'kurdistan', lat: 37.1487, lng: 42.6859 },
  { id: 'soran', ku: 'سۆران', en: 'Soran', ar: 'سوران', region: 'kurdistan', lat: 36.6536, lng: 44.5441 },
  { id: 'ranya', ku: 'ڕانیە', en: 'Ranya', ar: 'رانية', region: 'kurdistan', lat: 36.2551, lng: 44.8824 },
  { id: 'kalar', ku: 'کەلار', en: 'Kalar', ar: 'كلار', region: 'kurdistan', lat: 34.629, lng: 45.322 },
  { id: 'chamchamal', ku: 'چەمچەماڵ', en: 'Chamchamal', ar: 'جمجمال', region: 'kurdistan', lat: 35.5356, lng: 44.8342 },
  { id: 'akre', ku: 'ئاکرێ', en: 'Akre', ar: 'عقرة', region: 'kurdistan', lat: 36.7414, lng: 43.8933 },
  // Iraqi / Arab Cities second
  { id: 'baghdad', ku: 'بەغدا', en: 'Baghdad', ar: 'بغداد', region: 'iraq', lat: 33.3152, lng: 44.3661 },
  { id: 'mosul', ku: 'مووسڵ', en: 'Mosul', ar: 'الموصل', region: 'iraq', lat: 36.3489, lng: 43.1577 },
  { id: 'basra', ku: 'بەسڕە', en: 'Basra', ar: 'البصرة', region: 'iraq', lat: 30.5085, lng: 47.7804 },
  { id: 'karbala', ku: 'کەربەلا', en: 'Karbala', ar: 'كربلاء', region: 'iraq', lat: 32.616, lng: 44.0249 },
  { id: 'najaf', ku: 'نەجەف', en: 'Najaf', ar: 'النجف', region: 'iraq', lat: 32.0, lng: 44.336 },
  { id: 'hillah', ku: 'حللە', en: 'Hillah', ar: 'الحلة', region: 'iraq', lat: 32.4637, lng: 44.4196 },
  { id: 'nasiriyah', ku: 'ناسریە', en: 'Nasiriyah', ar: 'الناصرية', region: 'iraq', lat: 31.058, lng: 46.2573 },
  { id: 'tikrit', ku: 'تکریت', en: 'Tikrit', ar: 'تكريت', region: 'iraq', lat: 34.6158, lng: 43.6786 },
  { id: 'ramadi', ku: 'ڕومادی', en: 'Ramadi', ar: 'الرمادي', region: 'iraq', lat: 33.4258, lng: 43.2992 },
  { id: 'amarah', ku: 'عەمارە', en: 'Amarah', ar: 'العمارة', region: 'iraq', lat: 31.8356, lng: 47.1448 },
];

const RADIUS_OPTIONS = [
  { km: 10, label: '10 km' },
  { km: 25, label: '25 km' },
  { km: 50, label: '50 km' },
  { km: 0, label: 'Full City' },
];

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
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customPin, setCustomPin] = useState<CustomMapPin | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(25);
  const [mapInteracting, setMapInteracting] = useState(false);
  const [centerTarget, setCenterTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [placeResults, setPlaceResults] = useState<Array<{ id: string; name: string; subtitle: string; lat: number; lng: number }>>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  const isDropdownVisible = dropdownOpen || search.trim().length > 0;

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setPlaceResults([]);
      setSearchingPlaces(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const hl = isAr ? 'ar' : isKu ? 'ckb,ar,en' : 'en';
        const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=iq&limit=6&accept-language=${encodeURIComponent(
          hl
        )}&q=${encodeURIComponent(q)}`;
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'FroshiarApp/1.0' },
        });
        const data = await res.json();
        if (Array.isArray(data)) {
          setPlaceResults(
            data.map((item: any) => {
              const parts = String(item.display_name || '').split(',').map((s: string) => s.trim());
              return {
                id: String(item.place_id),
                name: parts[0] || q,
                subtitle: parts.slice(1, 3).join('، '),
                lat: parseFloat(item.lat),
                lng: parseFloat(item.lon),
              };
            }).filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
          );
        }
      } catch {
        // Ignore abort / network errors
      } finally {
        setSearchingPlaces(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, isAr, isKu]);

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

  const mapPins: MapCityPin[] = useMemo(
    () =>
      SPONSOR_CITIES.filter((c) => c.lat !== undefined && c.lng !== undefined).map((c) => ({
        id: c.id,
        label: isAr ? c.ar : isKu ? c.ku : c.en,
        lat: c.lat as number,
        lng: c.lng as number,
      })),
    [isAr, isKu]
  );

  const toggleCity = (cityId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cityObj = SPONSOR_CITIES.find((c) => c.id === cityId);
    if (cityObj?.lat && cityObj?.lng) {
      setCenterTarget({ lat: cityObj.lat, lng: cityObj.lng, zoom: 9 });
    } else if (cityId === 'all_iraq') {
      setCenterTarget({ lat: 33.4, lng: 43.9, zoom: 6 });
    }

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

  const selectMapSearchPlace = (place: { name: string; lat: number; lng: number }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Find nearest preset city pin for reference
    let nearest = mapPins[0];
    let bestD = Infinity;
    for (const p of mapPins) {
      const d = Math.hypot(p.lat - place.lat, p.lng - place.lng);
      if (d < bestD) {
        bestD = d;
        nearest = p;
      }
    }
    setCenterTarget({ lat: place.lat, lng: place.lng, zoom: 12 });
    setCustomPin({
      lat: place.lat,
      lng: place.lng,
      nearest: { ...nearest, label: place.name },
    });
    const tag = radiusKm === 0 ? place.name : `${place.name} (${radiusKm} km)`;
    const withoutAll = selectedCities.filter((c) => c !== 'all_iraq');
    if (!withoutAll.includes(tag)) {
      onChange([...withoutAll, tag]);
    }
    setSearch('');
    setPlaceResults([]);
  };

  const applyMapPin = () => {
    if (!customPin) return;
    const cityName = customPin.nearest.label || getCityLabel(customPin.nearest.id, lang);
    const tag = radiusKm === 0 ? cityName : `${cityName} (${radiusKm} km)`;
    const withoutAll = selectedCities.filter((c) => c !== 'all_iraq');
    if (!withoutAll.includes(tag)) {
      onChange([...withoutAll, tag]);
    }
    setCustomPin(null);
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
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
                {isKu ? 'لە Google Maps زووم بکە یان گەڕان بکە' : 'Zoom & pan Google Maps or search below'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
            >
              <Ionicons name="close" size={20} color={colors.black} />
            </TouchableOpacity>
          </View>

          <ScrollView
            scrollEnabled={!mapInteracting}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16, gap: 14 }}
          >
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

            {/* Real Iraq Map Search Results */}
            {search.trim().length >= 2 && (searchingPlaces || placeResults.length > 0) && (
              <View
                style={[
                  styles.searchResultsBox,
                  {
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {searchingPlaces && (
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, padding: 12 }}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={[{ fontSize: 12.5, color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
                      {isKu ? 'گەڕان لە نەخشەی عێراق...' : 'Searching Iraq map...'}
                    </Text>
                  </View>
                )}
                {placeResults.map((place) => (
                  <TouchableOpacity
                    key={place.id}
                    activeOpacity={0.78}
                    onPress={() => selectMapSearchPlace(place)}
                    style={[
                      styles.searchResultRow,
                      {
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                        borderBottomColor: isDark ? '#273549' : '#E2E8F0',
                      },
                    ]}
                  >
                    <Ionicons name="location-outline" size={18} color="#10B981" />
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={[
                          { fontSize: 13.5, fontWeight: '700', color: colors.black, textAlign },
                          isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                        ]}
                      >
                        {place.name}
                      </Text>
                      {!!place.subtitle && (
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 11.5, color: colors.gray500, textAlign }}
                        >
                          {place.subtitle}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="navigate-outline" size={16} color={colors.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Real Google Maps Tile Interactive Map */}
            <View
              style={[
                styles.mapCard,
                {
                  backgroundColor: isDark ? '#0B1324' : '#F8FAFC',
                  borderColor: isDark ? '#1E293B' : '#E2E8F0',
                },
              ]}
            >
              <View style={[styles.mapTopBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
                <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="map" size={15} color={colors.primary} />
                  <Text style={[{ fontSize: 12, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'نەخشەی گۆگڵ · زووم و پین بکە' : 'Google Maps · Zoom & Pin'}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => toggleCity('all_iraq')}>
                  <Text style={[{ fontSize: 11.5, fontWeight: '800', color: colors.primary }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                    {isKu ? 'هەموو عێراق' : 'All Iraq'}
                  </Text>
                </TouchableOpacity>
              </View>

              <InteractiveGoogleMap
                cities={mapPins}
                selectedIds={selectedCities}
                customPin={customPin}
                radiusKm={radiusKm}
                lang={lang}
                centerTarget={centerTarget}
                onToggleCity={toggleCity}
                onDropCustomPin={setCustomPin}
                onInteractionChange={setMapInteracting}
              />

              {/* Radius Picker when user taps on map */}
              {customPin && (
                <View style={[styles.pinBanner, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: '#10B981' }]}>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      📍 {getCityLabel(customPin.nearest.id, lang)} ({customPin.lat.toFixed(2)}, {customPin.lng.toFixed(2)})
                    </Text>
                    <TouchableOpacity onPress={applyMapPin} style={[styles.pinConfirmBtn, { backgroundColor: '#10B981' }]}>
                      <Text style={{ fontSize: 11.5, fontWeight: '800', color: '#FFFFFF' }}>
                        {isKu ? 'زیادکردن' : 'Pin'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', gap: 6, marginTop: 8 }}>
                    {RADIUS_OPTIONS.map((r) => {
                      const act = radiusKm === r.km;
                      return (
                        <TouchableOpacity
                          key={r.label}
                          onPress={() => setRadiusKm(r.km)}
                          style={[
                            styles.radiusChip,
                            {
                              backgroundColor: act ? '#10B98122' : 'transparent',
                              borderColor: act ? '#10B981' : (isDark ? '#334155' : '#CBD5E1'),
                            },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: act ? '#10B981' : colors.gray500 }}>
                            {r.km === 0 ? (isKu ? 'هەموو شار' : 'Full') : r.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}
            </View>

            {/* City Selection Dropdown (Kurdistan first, then Iraq) */}
            <View>
              <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.gray500, marginBottom: 8, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isAr ? 'اختر المدن' : isKu ? 'هەڵبژاردنی شارەکان' : 'Select Cities'}
              </Text>

              <TouchableOpacity
                activeOpacity={0.82}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                  setDropdownOpen((v) => !v);
                }}
                style={[
                  styles.dropdownTrigger,
                  {
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                    borderColor: isDropdownVisible ? colors.primary : (isDark ? '#334155' : '#E2E8F0'),
                  },
                ]}
              >
                <Ionicons name="list-outline" size={18} color={colors.primary} />
                <Text
                  numberOfLines={1}
                  style={[
                    { flex: 1, fontSize: 13.5, fontWeight: '700', color: colors.black, textAlign },
                    isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                  ]}
                >
                  {selectedCities.map((id) => getCityLabel(id, lang)).join('، ')}
                </Text>
                <View style={[styles.countBadge, { backgroundColor: `${colors.primary}22` }]}>
                  <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.primary }}>
                    {selectedCities.length}
                  </Text>
                </View>
                <Ionicons
                  name={isDropdownVisible ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.gray400}
                />
              </TouchableOpacity>

              {isDropdownVisible && (
                <View
                  style={[
                    styles.dropdownList,
                    {
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  {(
                    [
                      { key: 'all', title: null },
                      { key: 'kurdistan', title: isAr ? 'مدن إقليم كردستان' : isKu ? 'شارەکانی کوردستان' : 'Kurdistan Cities' },
                      { key: 'iraq', title: isAr ? 'المدن العراقية الأخرى' : isKu ? 'شارەکانی تری عێراق' : 'Other Iraqi Cities' },
                    ] as const
                  ).map((group) => {
                    const items = filteredCities.filter((c) => c.region === group.key);
                    if (items.length === 0) return null;
                    return (
                      <View key={group.key}>
                        {group.title && (
                          <View
                            style={[
                              styles.groupHeader,
                              {
                                backgroundColor: isDark ? '#0F172A' : '#E2E8F0',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                { fontSize: 11.5, fontWeight: '800', color: colors.primary, textAlign },
                                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                              ]}
                            >
                              {group.title}
                            </Text>
                          </View>
                        )}
                        {items.map((c) => {
                          const active = selectedCities.includes(c.id);
                          return (
                            <TouchableOpacity
                              key={c.id}
                              activeOpacity={0.75}
                              onPress={() => toggleCity(c.id)}
                              style={[
                                styles.dropdownRow,
                                {
                                  flexDirection: isRTL ? 'row-reverse' : 'row',
                                  borderBottomColor: isDark ? '#273549' : '#E2E8F0',
                                  backgroundColor: active ? `${colors.primary}15` : 'transparent',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  {
                                    flex: 1,
                                    fontSize: 13.5,
                                    fontWeight: active ? '800' : '600',
                                    color: active ? colors.primary : colors.black,
                                    textAlign,
                                  },
                                  isKu && { fontFamily: active ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT },
                                ]}
                              >
                                {isAr ? c.ar : isKu ? c.ku : c.en}
                              </Text>
                              <Ionicons
                                name={active ? 'checkmark-circle' : 'ellipse-outline'}
                                size={20}
                                color={active ? colors.primary : colors.gray400}
                              />
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    );
                  })}
                </View>
              )}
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    width: '100%',
    maxWidth: 500,
    maxHeight: '86%',
    borderRadius: 26,
    borderWidth: 1,
    padding: 18,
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
  searchResultsBox: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  searchResultRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
  },
  mapCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
  },
  mapTopBar: {
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 4,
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
  dropdownTrigger: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  dropdownList: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupHeader: {
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  dropdownRow: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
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
