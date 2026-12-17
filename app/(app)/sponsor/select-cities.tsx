import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { AppHeader } from '@/components/common/AppHeader';
import {
  InteractiveGoogleMap,
  type CustomMapPin,
  type MapCityPin,
} from '@/components/sponsor/InteractiveGoogleMap';
import { SPONSOR_CITIES, getCityLabel } from '@/components/sponsor/CityPickerModal';
import { RadiusSlider } from '@/components/sponsor/RadiusSlider';
import { IRAQ_MAP_LABELS } from '@/lib/sponsor/iraqMapLabels';
import { useAppTheme } from '@/contexts/ThemeContext';
import { useRTL } from '@/lib/rtl';
import { useResponsive } from '@/hooks/useResponsive';
import { useLanguageStore } from '@/store/languageStore';
import { useSponsorStore } from '@/store/sponsorStore';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

const DEFAULT_CITY_KM = 16;
const DEFAULT_PIN_KM = 16; // 10 miles in Meta Ads Manager

export default function SelectCitiesScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { isRTL, textAlign } = useRTL();
  const { isTablet, contentContainerStyle } = useResponsive();
  const lang = useLanguageStore((s) => s.language);
  const isKu = lang === 'ku';
  const isAr = lang === 'ar';

  const { draftTargetCities, draftCityRadii, setDraftTargetCities, setDraftCityRadii } = useSponsorStore();

  const [selectedCities, setSelectedCities] = useState<string[]>(draftTargetCities);
  const [cityRadii, setCityRadii] = useState<Record<string, number>>(draftCityRadii);
  const [focusedCityId, setFocusedCityId] = useState<string | null>(
    draftTargetCities[0] || null
  );
  const [customLocCoords, setCustomLocCoords] = useState<
    Record<string, { lat: number; lng: number }>
  >({});
  const [search, setSearch] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);
  const [customPin, setCustomPin] = useState<CustomMapPin | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(DEFAULT_CITY_KM);
  const [dropPinMode, setDropPinMode] = useState(false);
  const [radiusSliderDragging, setRadiusSliderDragging] = useState(false);
  const [mapInteracting, setMapInteracting] = useState(false);
  const [centerTarget, setCenterTarget] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const [placeResults, setPlaceResults] = useState<
    Array<{ id: string; name: string; subtitle: string; lat: number; lng: number }>
  >([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [citiesTableOpen, setCitiesTableOpen] = useState(false);

  // Sync initial center on the first selected city, or center on Iraq when empty
  useEffect(() => {
    const first = SPONSOR_CITIES.find((c) => c.id === selectedCities[0]);
    if (first?.lat && first?.lng) {
      setCenterTarget({ lat: first.lat, lng: first.lng, zoom: 9 });
    } else {
      setCenterTarget({ lat: 34.4, lng: 44.2, zoom: 6 });
    }
  }, []);

  // Real Iraq-only map place search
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
            data
              .map((item: any) => {
                const parts = String(item.display_name || '')
                  .split(',')
                  .map((s: string) => s.trim());
                return {
                  id: String(item.place_id),
                  name: parts[0] || q,
                  subtitle: parts.slice(1, 3).join('، '),
                  lat: parseFloat(item.lat),
                  lng: parseFloat(item.lon),
                };
              })
              .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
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
      setCenterTarget({ lat: cityObj.lat, lng: cityObj.lng, zoom: 10 });
      setCustomPin(null);
    } else if (cityId === 'all_iraq') {
      setCenterTarget({ lat: 33.4, lng: 43.9, zoom: 6 });
      setCustomPin(null);
    }

    setSelectedCities((prev) => {
      if (cityId === 'all_iraq') {
        setFocusedCityId(null);
        return ['all_iraq'];
      }
      if (prev.includes('all_iraq')) {
        const allIds = SPONSOR_CITIES.filter((c) => c.id !== 'all_iraq').map((c) => c.id);
        const next = allIds.filter((id) => id !== cityId);
        setFocusedCityId(next[0] || null);
        return next;
      }
      if (prev.includes(cityId)) {
        const next = prev.filter((c) => c !== cityId);
        if (focusedCityId === cityId) setFocusedCityId(next[0] || null);
        return next;
      }
      setFocusedCityId(cityId);
      setCityRadii((r) => (r[cityId] !== undefined ? r : { ...r, [cityId]: DEFAULT_CITY_KM }));
      return [...prev, cityId];
    });
  };

  const selectMapSearchPlace = (place: { name: string; lat: number; lng: number }) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    let nearest = mapPins[0];
    let bestD = Infinity;
    for (const p of mapPins) {
      const d = Math.hypot(p.lat - place.lat, p.lng - place.lng);
      if (d < bestD) {
        bestD = d;
        nearest = p;
      }
    }
    setCenterTarget({ lat: place.lat, lng: place.lng, zoom: 11 });
    setCustomPin({
      lat: place.lat,
      lng: place.lng,
      nearest: { ...nearest, label: place.name },
    });
    setCustomLocCoords((prev) => ({ ...prev, [place.name]: { lat: place.lat, lng: place.lng } }));
    setFocusedCityId(place.name);
    setCityRadii((r) => ({ ...r, [place.name]: radiusKm }));
    setSelectedCities((prev) => {
      const withoutAll = prev.filter((c) => c !== 'all_iraq');
      return withoutAll.includes(place.name) ? withoutAll : [...withoutAll, place.name];
    });
    setSearch('');
    setPlaceResults([]);
  };

  const handleDropMapPin = (pin: CustomMapPin) => {
    // Find nearest named place across all 55+ Iraq/Kurdistan cities, towns & districts
    let nearestName = pin.nearest.label;
    let nearestId = pin.nearest.id;
    let bestD = Infinity;
    for (const lbl of IRAQ_MAP_LABELS) {
      if (lbl.tier > 3) continue;
      const d = Math.hypot(lbl.lat - pin.lat, lbl.lng - pin.lng);
      if (d < bestD) {
        bestD = d;
        nearestName = isAr ? lbl.ar : isKu ? lbl.ku : lbl.en;
        nearestId = lbl.id;
      }
    }
    setCustomPin({
      lat: pin.lat,
      lng: pin.lng,
      nearest: { ...pin.nearest, id: nearestId, label: nearestName },
    });
    setRadiusKm(DEFAULT_PIN_KM);
    setDropPinMode(false);
    setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 120);
  };

  const activeRadiusKm = focusedCityId
    ? (cityRadii[focusedCityId] ?? radiusKm)
    : radiusKm;

  const setActiveRadius = (nextKm: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setRadiusKm(nextKm);
    if (focusedCityId && focusedCityId !== 'all_iraq') {
      setCityRadii((prev) => ({ ...prev, [focusedCityId]: nextKm }));
    }
  };

  const adjustRadius = (delta: number) => {
    const base = activeRadiusKm === 0 ? 25 : activeRadiusKm;
    setActiveRadius(Math.max(1, Math.min(80, base + delta)));
  };

  const removeSelectedCity = (cityId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSelectedCities((prev) => {
      const next = prev.filter((c) => c !== cityId);
      if (focusedCityId === cityId) setFocusedCityId(next[0] || null);
      return next;
    });
  };

  const focusSelectedCity = (cityId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFocusedCityId(cityId);
    const preset = SPONSOR_CITIES.find((c) => c.id === cityId);
    if (preset?.lat && preset?.lng) {
      setCenterTarget({ lat: preset.lat, lng: preset.lng, zoom: 10 });
    } else if (customLocCoords[cityId]) {
      setCenterTarget({ ...customLocCoords[cityId], zoom: 11 });
    }
  };

  const applyMapPin = () => {
    if (!customPin) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const cityName = customPin.nearest.label || getCityLabel(customPin.nearest.id, lang);
    setCustomLocCoords((prev) => ({ ...prev, [cityName]: { lat: customPin.lat, lng: customPin.lng } }));
    setFocusedCityId(cityName);
    setCityRadii((prev) => ({ ...prev, [cityName]: 16 }));
    setSelectedCities((prev) => {
      const withoutAll = prev.filter((c) => c !== 'all_iraq');
      return withoutAll.includes(cityName) ? withoutAll : [...withoutAll, cityName];
    });
    setCustomPin(null);
  };

  const handleConfirm = () => {
    setDraftTargetCities(selectedCities);
    setDraftCityRadii(cityRadii);
    router.back();
  };

  const kurdishCities = useMemo(() => SPONSOR_CITIES.filter((c) => c.region === 'kurdistan'), []);
  const arabCities = useMemo(() => SPONSOR_CITIES.filter((c) => c.region === 'iraq'), []);

  const allIraqOn = selectedCities.includes('all_iraq');
  const allKurdistanOn = useMemo(
    () =>
      !allIraqOn &&
      kurdishCities.every((c) => selectedCities.includes(c.id)) &&
      !arabCities.some((c) => selectedCities.includes(c.id)),
    [allIraqOn, kurdishCities, arabCities, selectedCities]
  );
  const allArabOn = useMemo(
    () =>
      !allIraqOn &&
      arabCities.every((c) => selectedCities.includes(c.id)) &&
      !kurdishCities.some((c) => selectedCities.includes(c.id)),
    [allIraqOn, arabCities, kurdishCities, selectedCities]
  );

  const toggleRegionSwitch = (kind: 'kurdistan' | 'iraq' | 'all') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (kind === 'all') {
      if (allIraqOn) {
        setSelectedCities([]);
      } else {
        setSelectedCities(['all_iraq']);
        setCenterTarget({ lat: 33.4, lng: 43.9, zoom: 6 });
      }
      return;
    }

    const groupIds = (kind === 'kurdistan' ? kurdishCities : arabCities).map((c) => c.id);
    const currentlyOn = kind === 'kurdistan' ? allKurdistanOn : allArabOn;

    if (currentlyOn) {
      setSelectedCities([]);
    } else {
      // Mutually exclusive: only this group is selected
      setSelectedCities(groupIds);
      const anchor = kind === 'kurdistan' ? kurdishCities[0] : arabCities[0];
      if (anchor?.lat && anchor?.lng) {
        setCenterTarget({ lat: anchor.lat, lng: anchor.lng, zoom: 7 });
      }
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.gray50 }]}>
      <AppHeader
        title={isAr ? 'تحديد المدن والموقع' : isKu ? 'دیاریکردنی شار و شوێن' : 'Select Cities & Map'}
        showBack
        onBack={() => router.back()}
      />

      <ScrollView
        ref={scrollViewRef}
        scrollEnabled={!mapInteracting && !radiusSliderDragging}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.body, isTablet && contentContainerStyle]}
      >
        {/* Search Bar (Iraq-only real places) */}
        <View
          style={[
            styles.searchBox,
            {
              flexDirection: isRTL ? 'row-reverse' : 'row',
              backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
              borderColor: isDark ? '#334155' : '#E2E8F0',
            },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.gray400} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={isAr ? 'ابحث في العراق...' : isKu ? 'گەڕان لە نەخشەی عێراق...' : 'Search places in Iraq...'}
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
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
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
                    <Text numberOfLines={1} style={{ fontSize: 11.5, color: colors.gray500, textAlign }}>
                      {place.subtitle}
                    </Text>
                  )}
                </View>
                <Ionicons name="navigate-outline" size={16} color={colors.primary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* City Selection Button -> opens clean separated table modal */}
        <View>
          <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.gray500, marginBottom: 8, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isAr ? 'المدن المختارة' : isKu ? 'هەڵبژاردنی شارەکان' : 'Select Cities'}
          </Text>
          <TouchableOpacity
            activeOpacity={0.82}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setCitiesTableOpen(true);
            }}
            style={[
              styles.dropdownTrigger,
              {
                flexDirection: isRTL ? 'row-reverse' : 'row',
                backgroundColor: isDark ? '#1E293B' : '#FFFFFF',
                borderColor: isDark ? '#334155' : '#E2E8F0',
              },
            ]}
          >
            <Ionicons name="list-outline" size={18} color={colors.primary} />
            <Text
              numberOfLines={1}
              style={[
                {
                  flex: 1,
                  fontSize: 13.5,
                  fontWeight: '700',
                  color: selectedCities.length === 0 ? colors.gray400 : colors.black,
                  textAlign,
                },
                isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
              ]}
            >
              {selectedCities.length === 0
                ? (isAr ? 'اختر المدينة أو المنطقة...' : isKu ? 'شار یان شوێن دیاری بکە...' : 'Select city or area...')
                : selectedCities.map((id) => getCityLabel(id, lang)).join('، ')}
            </Text>
            <View style={[styles.countBadge, { backgroundColor: `${colors.primary}22` }]}>
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.primary }}>
                {selectedCities.length}
              </Text>
            </View>
            <Ionicons name={isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.gray400} />
          </TouchableOpacity>

          {/* Removable Selected Locations Chips (tap chip to focus & adjust its own km) */}
          {selectedCities.length > 0 && (
            <View style={[styles.selectedChipsWrap, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              {selectedCities.map((cid) => {
                const isFocused = focusedCityId === cid;
                return (
                  <View
                    key={cid}
                    style={[
                      styles.selectedTag,
                      {
                        flexDirection: isRTL ? 'row-reverse' : 'row',
                        backgroundColor: isFocused
                          ? '#10B98122'
                          : (isDark ? '#1E293B' : '#FFFFFF'),
                        borderColor: isFocused ? '#10B981' : (isDark ? '#334155' : '#CBD5E1'),
                      },
                    ]}
                  >
                    <TouchableOpacity activeOpacity={0.75} onPress={() => focusSelectedCity(cid)}>
                      <Text style={[{ fontSize: 12, fontWeight: isFocused ? '800' : '700', color: isFocused ? '#10B981' : colors.black }, isKu && { fontFamily: isFocused ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT }]}>
                        {getCityLabel(cid, lang)}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }} onPress={() => removeSelectedCity(cid)}>
                      <Ionicons name="close-circle" size={16} color="#EF4444" />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Full Google Map (Iraq Only, Meta-style Center Radius) */}
        <View
          style={[
            styles.mapCard,
            {
              backgroundColor: isDark ? '#0B1324' : '#FFFFFF',
              borderColor: isDark ? '#1E293B' : '#E2E8F0',
            },
          ]}
        >
          <View style={[styles.mapTopBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
            <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="map" size={16} color={colors.primary} />
              <Text style={[{ fontSize: 12.5, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'نەخشەی عێراق' : 'Iraq Map'}
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.82}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                setDropPinMode((v) => !v);
              }}
              style={[
                styles.dropPinBtn,
                {
                  flexDirection: isRTL ? 'row-reverse' : 'row',
                  backgroundColor: dropPinMode ? '#10B981' : (isDark ? '#1E293B' : '#F1F5F9'),
                  borderColor: dropPinMode ? '#10B981' : (isDark ? '#334155' : '#CBD5E1'),
                },
              ]}
            >
              <Ionicons name="location-sharp" size={14} color={dropPinMode ? '#FFFFFF' : '#10B981'} />
              <Text
                style={[
                  { fontSize: 11.5, fontWeight: '800', color: dropPinMode ? '#FFFFFF' : colors.black },
                  isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                ]}
              >
                {dropPinMode
                  ? (isAr ? 'اضغط على الخريطة' : isKu ? 'دەست بنێ بە شوێنەکە' : 'Tap map')
                  : (isAr ? 'تثبيت موقع' : isKu ? 'دیاریکردنی شوێن' : 'Drop Pin')}
              </Text>
            </TouchableOpacity>
          </View>

          <InteractiveGoogleMap
            cities={mapPins}
            selectedIds={selectedCities}
            cityRadii={cityRadii}
            focusedId={focusedCityId}
            customLocations={Object.entries(customLocCoords)
              .filter(([id]) => selectedCities.includes(id))
              .map(([id, pt]) => ({
                id,
                lat: pt.lat,
                lng: pt.lng,
                radiusKm: cityRadii[id] ?? radiusKm,
              }))}
            customPin={customPin}
            radiusKm={activeRadiusKm}
            height={320}
            lang={lang}
            centerTarget={centerTarget}
            dropPinEnabled={dropPinMode}
            onToggleCity={toggleCity}
            onDropCustomPin={handleDropMapPin}
            onInteractionChange={setMapInteracting}
          />

          {/* Single-Line Meta-Style Radius Slider (1 - 80 km) */}
          <View style={styles.radiusSection}>
            <View style={[styles.radiusBar, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[{ fontSize: 11.5, fontWeight: '700', color: colors.gray500 }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {focusedCityId && focusedCityId !== 'all_iraq'
                  ? (isKu
                      ? `مەودای ${getCityLabel(focusedCityId, lang)}`
                      : `${getCityLabel(focusedCityId, lang)} radius`)
                  : (isKu ? 'مەودا (1 - 80 km)' : 'Radius (1 - 80 km)')}
              </Text>
              <TouchableOpacity
                onPress={() => setActiveRadius(activeRadiusKm === 0 ? DEFAULT_CITY_KM : 0)}
                style={[
                  styles.radiusChip,
                  {
                    backgroundColor: activeRadiusKm === 0 ? '#10B98122' : 'transparent',
                    borderColor: activeRadiusKm === 0 ? '#10B981' : (isDark ? '#334155' : '#CBD5E1'),
                  },
                ]}
              >
                <Text style={{ fontSize: 11, fontWeight: '700', color: activeRadiusKm === 0 ? '#10B981' : colors.gray500 }}>
                  {isKu ? 'هەموو شار' : 'Full City'}
                </Text>
              </TouchableOpacity>
            </View>

            <RadiusSlider
              min={1}
              max={80}
              value={activeRadiusKm === 0 ? DEFAULT_CITY_KM : activeRadiusKm}
              onChange={(km) => setActiveRadius(km)}
              onDragStateChange={setRadiusSliderDragging}
            />

            <Text style={[{ fontSize: 10.5, color: colors.gray400, marginTop: 6, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT }]}>
              {isKu
                ? 'Meta (FB & IG): 1–80 km · TikTok: 1–50 km · YouTube: 1–80+ km'
                : 'Meta (FB & IG): 1–80 km · TikTok: 1–50 km · YouTube: 1–80+ km'}
            </Text>
          </View>

          {/* Pin confirmation with Add & Remove buttons when user taps custom point on map */}
          {customPin && (
            <View style={[styles.pinBanner, { backgroundColor: isDark ? '#1E293B' : '#F8FAFC', borderColor: '#10B981' }]}>
              <View style={{ flexDirection: isRTL ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text numberOfLines={1} style={[{ flex: 1, fontSize: 12.5, fontWeight: '800', color: colors.black, textAlign }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                  📍 {customPin.nearest.label || getCityLabel(customPin.nearest.id, lang)}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      setCustomPin(null);
                    }}
                    style={[styles.pinRemoveBtn, { backgroundColor: '#EF444420', borderColor: '#EF4444' }]}
                  >
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={applyMapPin} style={[styles.pinConfirmBtn, { backgroundColor: '#10B981' }]}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                      {isKu ? 'زیادکردن' : 'Add'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Bottom Confirm */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            borderTopColor: isDark ? '#1E293B' : '#E2E8F0',
          },
        ]}
      >
        <TouchableOpacity
          onPress={handleConfirm}
          style={[styles.confirmBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[{ fontSize: 15, fontWeight: '800', color: '#0F172A' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
            {isKu ? `پەسەندکردن (${selectedCities.length})` : `Confirm (${selectedCities.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Clean Centered Table Modal separating Kurdistan & Arab Cities */}
      <Modal
        visible={citiesTableOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setCitiesTableOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                borderColor: isDark ? '#1E293B' : '#E2E8F0',
              },
            ]}
          >
            <View style={[styles.modalHeader, { flexDirection: isRTL ? 'row-reverse' : 'row' }]}>
              <Text style={[{ fontSize: 16, fontWeight: '800', color: colors.black }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'هەڵبژاردنی شارەکان' : 'Select Cities'}
              </Text>
              <TouchableOpacity
                onPress={() => setCitiesTableOpen(false)}
                style={[styles.closeBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
              >
                <Ionicons name="close" size={20} color={colors.black} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 8 }}>
              {/* Single Unified 3-Way Segmented Switch: All Kurdistan | All Arab Cities | All Iraq */}
              <View
                style={[
                  styles.segmentedBar,
                  {
                    flexDirection: isRTL ? 'row-reverse' : 'row',
                    backgroundColor: isDark ? '#1E293B' : '#F1F5F9',
                    borderColor: isDark ? '#334155' : '#E2E8F0',
                  },
                ]}
              >
                {(
                  [
                    {
                      key: 'kurdistan' as const,
                      label: isAr ? 'كل كردستان' : isKu ? 'هەموو کوردستان' : 'All Kurdistan',
                      on: allKurdistanOn,
                    },
                    {
                      key: 'iraq' as const,
                      label: isAr ? 'كل المدن العربية' : isKu ? 'شارە عەرەبییەکان' : 'Arab Cities',
                      on: allArabOn,
                    },
                    {
                      key: 'all' as const,
                      label: isAr ? 'كل العراق' : isKu ? 'هەموو عێراق' : 'All Iraq',
                      on: allIraqOn,
                    },
                  ]
                ).map((item) => (
                  <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.82}
                    onPress={() => toggleRegionSwitch(item.key)}
                    style={[
                      styles.segmentBtn,
                      item.on && {
                        backgroundColor: '#10B981',
                        shadowColor: '#000',
                        shadowOpacity: 0.14,
                        shadowRadius: 4,
                        shadowOffset: { width: 0, height: 1 },
                        elevation: 2,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        {
                          fontSize: 11.5,
                          fontWeight: '800',
                          color: item.on ? '#FFFFFF' : colors.gray500,
                          textAlign: 'center',
                        },
                        isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Two Columns Side-by-Side: Left = Arab Cities, Right = Kurdistan Cities */}
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                {/* Left Column: Iraqi / Arab Cities */}
                <View
                  style={[
                    styles.tableSection,
                    {
                      flex: 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={[styles.sectionHeader, { backgroundColor: isDark ? '#0F172A' : '#E2E8F0' }]}>
                    <Text numberOfLines={1} style={[{ fontSize: 12, fontWeight: '800', color: colors.gray500, textAlign: 'center' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'المدن العراقية' : isKu ? 'شارە عەرەبییەکان' : 'Arab Cities'}
                    </Text>
                  </View>
                  {arabCities.map((c) => {
                    const active = allIraqOn || selectedCities.includes(c.id);
                    return (
                      <TouchableOpacity
                        key={c.id}
                        activeOpacity={0.75}
                        onPress={() => toggleCity(c.id)}
                        style={[
                          styles.tableRow,
                          {
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            borderBottomColor: isDark ? '#273549' : '#E2E8F0',
                            backgroundColor: active ? '#10B98118' : 'transparent',
                            paddingHorizontal: 10,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            {
                              flex: 1,
                              fontSize: 12.5,
                              fontWeight: active ? '800' : '600',
                              color: active ? '#10B981' : colors.black,
                              textAlign,
                            },
                            isKu && { fontFamily: active ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT },
                          ]}
                        >
                          {isAr ? c.ar : isKu ? c.ku : c.en}
                        </Text>
                        <Ionicons
                          name={active ? 'checkmark-circle' : 'ellipse-outline'}
                          size={18}
                          color={active ? '#10B981' : colors.gray400}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Right Column: Kurdistan Cities */}
                <View
                  style={[
                    styles.tableSection,
                    {
                      flex: 1,
                      backgroundColor: isDark ? '#1E293B' : '#F8FAFC',
                      borderColor: isDark ? '#334155' : '#E2E8F0',
                    },
                  ]}
                >
                  <View style={[styles.sectionHeader, { backgroundColor: `${colors.primary}1A` }]}>
                    <Text numberOfLines={1} style={[{ fontSize: 12, fontWeight: '800', color: colors.primary, textAlign: 'center' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                      {isAr ? 'كردستان' : isKu ? 'شارەکانی کوردستان' : 'Kurdistan'}
                    </Text>
                  </View>
                  {kurdishCities.map((c) => {
                    const active = allIraqOn || selectedCities.includes(c.id);
                    return (
                      <TouchableOpacity
                        key={c.id}
                        activeOpacity={0.75}
                        onPress={() => toggleCity(c.id)}
                        style={[
                          styles.tableRow,
                          {
                            flexDirection: isRTL ? 'row-reverse' : 'row',
                            borderBottomColor: isDark ? '#273549' : '#E2E8F0',
                            backgroundColor: active ? '#10B98118' : 'transparent',
                            paddingHorizontal: 10,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          style={[
                            {
                              flex: 1,
                              fontSize: 12.5,
                              fontWeight: active ? '800' : '600',
                              color: active ? '#10B981' : colors.black,
                              textAlign,
                            },
                            isKu && { fontFamily: active ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT },
                          ]}
                        >
                          {isAr ? c.ar : isKu ? c.ku : c.en}
                        </Text>
                        <Ionicons
                          name={active ? 'checkmark-circle' : 'ellipse-outline'}
                          size={18}
                          color={active ? '#10B981' : colors.gray400}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            <TouchableOpacity
              onPress={() => setCitiesTableOpen(false)}
              style={[styles.confirmBtn, { backgroundColor: colors.primary, marginTop: 10 }]}
            >
              <Text style={[{ fontSize: 14.5, fontWeight: '800', color: '#0F172A' }, isKu && { fontFamily: SETTINGS_KURDISH_FONT_BOLD }]}>
                {isKu ? 'تەواو' : 'Done'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, paddingBottom: 24, gap: 14 },
  searchBox: {
    height: 46,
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
  dropPinBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 4,
  },
  radiusSection: {
    marginTop: 10,
  },
  radiusBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  radiusStepBtn: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radiusChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  pinBanner: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  pinRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinConfirmBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  selectedChipsWrap: {
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  selectedTag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 6,
  },
  dropdownTrigger: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  footer: {
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
  },
  confirmBtn: {
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '82%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
  },
  modalHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedBar: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  tableSection: {
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionHeader: {
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  tableRow: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 10,
  },
});
