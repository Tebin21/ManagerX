import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Image,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
  GestureResponderEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';
import { IRAQ_BORDER_COORDS } from '@/lib/sponsor/iraqBorder';
import { IRAQ_MAP_LABELS } from '@/lib/sponsor/iraqMapLabels';
import { SETTINGS_KURDISH_FONT, SETTINGS_KURDISH_FONT_BOLD } from '@/lib/settingsFont';

export interface MapCityPin {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export interface CustomMapPin {
  lat: number;
  lng: number;
  nearest: MapCityPin;
}

interface Props {
  cities: MapCityPin[];
  selectedIds: string[];
  cityRadii?: Record<string, number>;
  focusedId?: string | null;
  customLocations?: Array<{ id: string; lat: number; lng: number; radiusKm: number }>;
  customPin: CustomMapPin | null;
  radiusKm: number; // 0 = Full City (default fallback)
  height?: number;
  lang: string | null;
  centerTarget?: { lat: number; lng: number; zoom?: number } | null;
  dropPinEnabled?: boolean;
  onToggleCity: (cityId: string) => void;
  onDropCustomPin: (pin: CustomMapPin) => void;
  onInteractionChange?: (interacting: boolean) => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 6;
const MAX_ZOOM = 16;

const IRAQ_BOUNDS = {
  minLat: 29.0,
  maxLat: 37.45,
  minLng: 38.7,
  maxLng: 48.7,
};

function clampIraqCenter(lat: number, lng: number) {
  return {
    lat: Math.max(IRAQ_BOUNDS.minLat, Math.min(IRAQ_BOUNDS.maxLat, lat)),
    lng: Math.max(IRAQ_BOUNDS.minLng, Math.min(IRAQ_BOUNDS.maxLng, lng)),
  };
}

function isPointInIraq(lat: number, lng: number): boolean {
  let inside = false;
  for (let i = 0, j = IRAQ_BORDER_COORDS.length - 1; i < IRAQ_BORDER_COORDS.length; j = i++) {
    const [yi, xi] = IRAQ_BORDER_COORDS[i];
    const [yj, xj] = IRAQ_BORDER_COORDS[j];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function latLngToWorldPx(lat: number, lng: number, zoom: number) {
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const x = ((lng + 180) / 360) * scale;
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number) {
  const scale = Math.pow(2, zoom) * TILE_SIZE;
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function InteractiveGoogleMap({
  cities,
  selectedIds,
  cityRadii = {},
  focusedId = null,
  customLocations = [],
  customPin,
  radiusKm,
  height = 245,
  lang,
  centerTarget,
  dropPinEnabled = false,
  onToggleCity,
  onDropCustomPin,
  onInteractionChange,
}: Props) {
  const { colors, isDark } = useAppTheme();

  // Default centered on Kurdistan / Northern Iraq within Iraq bounds
  const [center, setCenter] = useState({ lat: 35.4, lng: 44.2 });
  const [zoom, setZoom] = useState(6);
  const [mapType, setMapType] = useState<'m' | 'y'>('m'); // 'm' = Google Roadmap, 'y' = Google Hybrid Satellite
  const [size, setSize] = useState({ width: 320, height });
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });
  const [dynamicPlaces, setDynamicPlaces] = useState<
    Array<{ id: string; label: string; lat: number; lng: number }>
  >([]);

  // Fetch local towns, neighborhoods & villages dynamically when zoomed in (>= 9)
  useEffect(() => {
    if (zoom < 9) {
      setDynamicPlaces([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const cPx = latLngToWorldPx(center.lat, center.lng, zoom);
        const nw = worldPxToLatLng(cPx.x - size.width / 2, cPx.y - size.height / 2, zoom);
        const se = worldPxToLatLng(cPx.x + size.width / 2, cPx.y + size.height / 2, zoom);
        const south = Math.max(IRAQ_BOUNDS.minLat, se.lat);
        const north = Math.min(IRAQ_BOUNDS.maxLat, nw.lat);
        const west = Math.max(IRAQ_BOUNDS.minLng, nw.lng);
        const east = Math.min(IRAQ_BOUNDS.maxLng, se.lng);
        if (south >= north || west >= east) return;

        const placeFilter = zoom >= 11 ? 'town|village|suburb|neighbourhood' : 'town|suburb';
        const query = `[out:json][timeout:6];node["place"~"${placeFilter}"](${south.toFixed(
          3
        )},${west.toFixed(3)},${north.toFixed(3)},${east.toFixed(3)});out 35;`;
        const res = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: `data=${encodeURIComponent(query)}`,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: controller.signal,
        });
        const data = await res.json();
        if (!Array.isArray(data?.elements)) return;

        const next: Array<{ id: string; label: string; lat: number; lng: number }> = [];
        for (const el of data.elements) {
          const tags = el.tags || {};
          const name =
            lang === 'ar'
              ? tags['name:ar'] || tags.name
              : lang === 'ku'
                ? tags['name:ckb'] || tags['name:ku'] || tags['name:ar'] || tags.name
                : tags['name:en'] || tags.name;
          if (!name || typeof el.lat !== 'number' || typeof el.lon !== 'number') continue;
          if (!isPointInIraq(el.lat, el.lon)) continue;
          // Skip if close to an existing curated label
          const nearCurated = IRAQ_MAP_LABELS.some(
            (c) => Math.hypot(c.lat - el.lat, c.lng - el.lon) < 0.04
          );
          if (nearCurated) continue;
          next.push({ id: `osm-${el.id}`, label: String(name), lat: el.lat, lng: el.lon });
        }
        setDynamicPlaces(next);
      } catch {
        // Ignore abort / network errors
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [center.lat, center.lng, zoom, size.width, size.height, lang]);

  // Sync external centerTarget when user taps a city preset
  const lastTargetRef = useRef<string>('');
  if (centerTarget) {
    const key = `${centerTarget.lat},${centerTarget.lng},${centerTarget.zoom ?? ''}`;
    if (key !== lastTargetRef.current) {
      lastTargetRef.current = key;
      setCenter(clampIraqCenter(centerTarget.lat, centerTarget.lng));
      if (centerTarget.zoom) setZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, centerTarget.zoom)));
    }
  }

  const centerRef = useRef(center);
  centerRef.current = center;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const dropPinEnabledRef = useRef(dropPinEnabled);
  dropPinEnabledRef.current = dropPinEnabled;
  const pinchStartDistRef = useRef<number | null>(null);
  const movedRef = useRef(false);

  const getTouchDistance = (touches: readonly any[]) => {
    if (touches.length < 2) return 0;
    const dx = touches[0].pageX - touches[1].pageX;
    const dy = touches[0].pageY - touches[1].pageY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const handleTapAt = (locX: number, locY: number) => {
    const curZoom = zoomRef.current;
    const curSize = sizeRef.current;
    const cPx = latLngToWorldPx(centerRef.current.lat, centerRef.current.lng, curZoom);
    const tapWorldX = cPx.x - curSize.width / 2 + locX;
    const tapWorldY = cPx.y - curSize.height / 2 + locY;
    const { lat, lng } = worldPxToLatLng(tapWorldX, tapWorldY, curZoom);

    // Check if user tapped close to a preset city pin (within 22px)
    let tappedCity: MapCityPin | null = null;
    let nearestCity = cities[0];
    let bestKm = Infinity;
    for (const c of cities) {
      const p = latLngToWorldPx(c.lat, c.lng, curZoom);
      const pxDist = Math.hypot(p.x - tapWorldX, p.y - tapWorldY);
      if (pxDist < 22) {
        tappedCity = c;
      }
      const km = distanceKm(lat, lng, c.lat, c.lng);
      if (km < bestKm) {
        bestKm = km;
        nearestCity = c;
      }
    }

    if (!dropPinEnabledRef.current) {
      return;
    }
    if (tappedCity) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onToggleCity(tappedCity.id);
    } else if (nearestCity && isPointInIraq(lat, lng)) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      onDropCustomPin({ lat, lng, nearest: nearestCity });
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          movedRef.current = false;
          pinchStartDistRef.current = null;
          onInteractionChange?.(true);
          if (evt.nativeEvent.touches.length >= 2) {
            pinchStartDistRef.current = getTouchDistance(evt.nativeEvent.touches);
          }
        },
        onPanResponderMove: (evt, gesture) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            movedRef.current = true;
            const d = getTouchDistance(touches);
            if (!pinchStartDistRef.current) {
              pinchStartDistRef.current = d;
              return;
            }
            const ratio = d / pinchStartDistRef.current;
            if (ratio > 1.28 && zoomRef.current < MAX_ZOOM) {
              setZoom((z) => Math.min(MAX_ZOOM, z + 1));
              pinchStartDistRef.current = d;
            } else if (ratio < 0.78 && zoomRef.current > MIN_ZOOM) {
              setZoom((z) => Math.max(MIN_ZOOM, z - 1));
              pinchStartDistRef.current = d;
            }
            return;
          }

          if (Math.abs(gesture.dx) > 4 || Math.abs(gesture.dy) > 4) {
            movedRef.current = true;
          }
          const curZoom = zoomRef.current;
          const cPx = latLngToWorldPx(centerRef.current.lat, centerRef.current.lng, curZoom);
          const candidate = worldPxToLatLng(cPx.x - gesture.dx, cPx.y - gesture.dy, curZoom);
          const clamped = clampIraqCenter(candidate.lat, candidate.lng);
          const clampedPx = latLngToWorldPx(clamped.lat, clamped.lng, curZoom);
          setDragOffset({ dx: cPx.x - clampedPx.x, dy: cPx.y - clampedPx.y });
        },
        onPanResponderRelease: (evt, gesture) => {
          onInteractionChange?.(false);
          pinchStartDistRef.current = null;

          if (!movedRef.current && Math.abs(gesture.dx) < 5 && Math.abs(gesture.dy) < 5) {
            setDragOffset({ dx: 0, dy: 0 });
            handleTapAt(evt.nativeEvent.locationX, evt.nativeEvent.locationY);
            return;
          }

          const curZoom = zoomRef.current;
          const cPx = latLngToWorldPx(centerRef.current.lat, centerRef.current.lng, curZoom);
          const nextLatLng = worldPxToLatLng(cPx.x - gesture.dx, cPx.y - gesture.dy, curZoom);
          setCenter(clampIraqCenter(nextLatLng.lat, nextLatLng.lng));
          setDragOffset({ dx: 0, dy: 0 });
        },
        onPanResponderTerminate: () => {
          onInteractionChange?.(false);
          pinchStartDistRef.current = null;
          setDragOffset({ dx: 0, dy: 0 });
        },
      }),
    [cities]
  );

  const cWorld = latLngToWorldPx(center.lat, center.lng, zoom);
  const topLeftX = cWorld.x - size.width / 2 - dragOffset.dx;
  const topLeftY = cWorld.y - size.height / 2 - dragOffset.dy;

  const maxTileIdx = Math.pow(2, zoom);
  const minTx = Math.floor(topLeftX / TILE_SIZE);
  const maxTx = Math.floor((topLeftX + size.width) / TILE_SIZE);
  const minTy = Math.max(0, Math.floor(topLeftY / TILE_SIZE));
  const maxTy = Math.min(maxTileIdx - 1, Math.floor((topLeftY + size.height) / TILE_SIZE));

  const tiles: Array<{ key: string; left: number; top: number; url: string }> = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
    for (let ty = minTy; ty <= maxTy; ty++) {
      // 100% free, zero-API-key, label-free tiles (ArcGIS Light/Dark Gray Base + Google Satellite)
      const url =
        mapType === 'y'
          ? `https://mt1.google.com/vt/lyrs=s&x=${wrappedTx}&y=${ty}&z=${zoom}&scale=2`
          : isDark
            ? `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/${zoom}/${ty}/${wrappedTx}`
            : `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${zoom}/${ty}/${wrappedTx}`;
      tiles.push({
        key: `${zoom}-${tx}-${ty}-${mapType}`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
        url,
      });
    }
  }

  const calcRadiusPx = (lat: number, km: number) => {
    if (km <= 0) return 0;
    const metersPerPx =
      (156543.03392 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom);
    return Math.max(16, Math.min(260, (km * 1000) / metersPerPx));
  };

  const radiusPx = useMemo(() => {
    if (!customPin || radiusKm <= 0) return 0;
    return calcRadiusPx(customPin.lat, radiusKm);
  }, [customPin, radiusKm, zoom]);

  return (
    <View
      style={[
        styles.container,
        {
          height,
          backgroundColor: isDark ? '#0B1324' : '#E2E8F0',
          borderColor: isDark ? '#334155' : '#CBD5E1',
        },
      ]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width > 0 && height > 0) setSize({ width, height });
      }}
      {...panResponder.panHandlers}
    >
      {/* Google Maps Tiles */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {tiles.map((t) => (
          <Image
            key={t.key}
            source={{ uri: t.url }}
            style={{
              position: 'absolute',
              left: t.left,
              top: t.top,
              width: TILE_SIZE,
              height: TILE_SIZE,
            }}
            resizeMode="cover"
          />
        ))}
      </View>

      {/* Mask neighboring countries outside Iraq's border */}
      {(() => {
        const iraqPts = IRAQ_BORDER_COORDS.map(([lat, lng]) => {
          const p = latLngToWorldPx(lat, lng, zoom);
          return `${(p.x - topLeftX).toFixed(1)},${(p.y - topLeftY).toFixed(1)}`;
        });
        const outerRect = `M0,0 H${size.width} V${size.height} H0 Z`;
        const iraqPath = `M${iraqPts[0]} L${iraqPts.slice(1).join(' L')} Z`;
        return (
          <Svg
            width={size.width}
            height={size.height}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <Path
              d={`${outerRect} ${iraqPath}`}
              fill={isDark ? '#0B1324' : '#E2E8F0'}
              fillRule="evenodd"
            />
            <Path
              d={iraqPath}
              fill="none"
              stroke={colors.primary}
              strokeWidth={1.6}
            />
          </Svg>
        );
      })()}

      {/* Zoom-responsive Bahij Janna City & District Labels */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {IRAQ_MAP_LABELS.map((lbl) => {
          if (zoom < lbl.minZoom) return null;
          const pos = latLngToWorldPx(lbl.lat, lbl.lng, zoom);
          const left = pos.x - topLeftX;
          const top = pos.y - topLeftY;
          if (left < -40 || left > size.width + 40 || top < -30 || top > size.height + 30) {
            return null;
          }
          const isSelected = selectedIds.includes(lbl.id);
          const labelText = lang === 'ar' ? lbl.ar : lang === 'ku' ? lbl.ku : lbl.en;
          const baseSize =
            lbl.tier === 1
              ? Math.min(15.5, 11 + (zoom - 6) * 0.65)
              : lbl.tier === 2
                ? Math.min(13.5, 9.5 + (zoom - 8) * 0.55)
                : Math.min(12, 9 + (zoom - 10) * 0.45);
          return (
            <View
              key={`lbl-${lbl.id}`}
              style={{
                position: 'absolute',
                left: left - 44,
                top: top + 6,
                width: 88,
                alignItems: 'center',
              }}
            >
              <Text
                numberOfLines={1}
                style={[
                  {
                    fontSize: baseSize,
                    fontWeight: lbl.tier === 1 ? '800' : '600',
                    color: isSelected
                      ? '#10B981'
                      : mapType === 'y' || isDark
                        ? '#FFFFFF'
                        : lbl.tier === 1
                          ? '#0F172A'
                          : '#334155',
                    textShadowColor:
                      mapType === 'y' || isDark ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.95)',
                    textShadowOffset: { width: 0, height: 0 },
                    textShadowRadius: 3,
                    textAlign: 'center',
                  },
                  (lang === 'ku' || lang === 'ar') && {
                    fontFamily: lbl.tier === 1 ? SETTINGS_KURDISH_FONT_BOLD : SETTINGS_KURDISH_FONT,
                  },
                ]}
              >
                {labelText}
              </Text>
            </View>
          );
        })}

        {/* Dynamic OpenStreetMap towns/villages/districts at zoom >= 9 */}
        {zoom >= 9 &&
          dynamicPlaces.map((dp) => {
            const pos = latLngToWorldPx(dp.lat, dp.lng, zoom);
            const left = pos.x - topLeftX;
            const top = pos.y - topLeftY;
            if (left < -40 || left > size.width + 40 || top < -30 || top > size.height + 30) {
              return null;
            }
            const dynSize = Math.min(11.5, 9 + (zoom - 9) * 0.45);
            return (
              <View
                key={dp.id}
                style={{
                  position: 'absolute',
                  left: left - 44,
                  top: top - 8,
                  width: 88,
                  alignItems: 'center',
                }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    {
                      fontSize: dynSize,
                      fontWeight: '600',
                      color: mapType === 'y' || isDark ? '#E2E8F0' : '#475569',
                      textShadowColor:
                        mapType === 'y' || isDark ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.95)',
                      textShadowOffset: { width: 0, height: 0 },
                      textShadowRadius: 3,
                      textAlign: 'center',
                    },
                    (lang === 'ku' || lang === 'ar') && {
                      fontFamily: SETTINGS_KURDISH_FONT,
                    },
                  ]}
                >
                  {dp.label}
                </Text>
              </View>
            );
          })}
      </View>

      {/* Selected City Pins & Meta-style Radius Circles */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {cities.map((c) => {
          const directlySelected = selectedIds.includes(c.id);
          const active = directlySelected || selectedIds.includes('all_iraq');
          if (!active) return null;
          const pos = latLngToWorldPx(c.lat, c.lng, zoom);
          const left = pos.x - topLeftX;
          const top = pos.y - topLeftY;
          if (left < -280 || left > size.width + 280 || top < -280 || top > size.height + 280) {
            return null;
          }
          const locRadius = cityRadii[c.id] ?? radiusKm;
          const cityRadiusPx = directlySelected
            ? calcRadiusPx(c.lat, locRadius > 0 ? locRadius : 16)
            : 0;
          const isFocused = focusedId === c.id;
          return (
            <React.Fragment key={c.id}>
              {cityRadiusPx > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    left: left - cityRadiusPx,
                    top: top - cityRadiusPx,
                    width: cityRadiusPx * 2,
                    height: cityRadiusPx * 2,
                    borderRadius: cityRadiusPx,
                    backgroundColor: isFocused
                      ? 'rgba(16, 185, 129, 0.22)'
                      : 'rgba(16, 185, 129, 0.12)',
                    borderWidth: isFocused ? 2.2 : 1.4,
                    borderColor: '#10B981',
                  }}
                />
              )}
              <View
                style={{
                  position: 'absolute',
                  left: left - 12,
                  top: top - 12,
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: 'rgba(16, 185, 129, 0.28)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={[
                    styles.pinDot,
                    {
                      backgroundColor: '#10B981',
                      borderColor: '#FFFFFF',
                    },
                  ]}
                />
              </View>
            </React.Fragment>
          );
        })}

        {/* Added Custom Pinned Locations with independent radii */}
        {customLocations.map((loc) => {
          const pos = latLngToWorldPx(loc.lat, loc.lng, zoom);
          const left = pos.x - topLeftX;
          const top = pos.y - topLeftY;
          const locPx = calcRadiusPx(loc.lat, loc.radiusKm > 0 ? loc.radiusKm : 16);
          const isFocused = focusedId === loc.id;
          return (
            <React.Fragment key={`cloc-${loc.id}`}>
              {locPx > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    left: left - locPx,
                    top: top - locPx,
                    width: locPx * 2,
                    height: locPx * 2,
                    borderRadius: locPx,
                    backgroundColor: isFocused
                      ? 'rgba(16, 185, 129, 0.22)'
                      : 'rgba(16, 185, 129, 0.12)',
                    borderWidth: isFocused ? 2.2 : 1.4,
                    borderColor: '#10B981',
                  }}
                />
              )}
              <View style={{ position: 'absolute', left: left - 12, top: top - 24 }}>
                <Ionicons name="location-sharp" size={24} color="#10B981" />
              </View>
            </React.Fragment>
          );
        })}

        {/* Custom Dropped Pin & Radius Circle */}
        {customPin && (() => {
          const pos = latLngToWorldPx(customPin.lat, customPin.lng, zoom);
          const left = pos.x - topLeftX;
          const top = pos.y - topLeftY;
          return (
            <>
              {radiusPx > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    left: left - radiusPx,
                    top: top - radiusPx,
                    width: radiusPx * 2,
                    height: radiusPx * 2,
                    borderRadius: radiusPx,
                    backgroundColor: 'rgba(16, 185, 129, 0.18)',
                    borderWidth: 1.5,
                    borderColor: '#10B981',
                  }}
                />
              )}
              <View
                style={{
                  position: 'absolute',
                  left: left - 14,
                  top: top - 28,
                }}
              >
                <Ionicons name="location-sharp" size={28} color="#10B981" />
              </View>
            </>
          );
        })()}
      </View>

      {/* Top-Left Map Type & Reset Controls */}
      <View style={styles.topControls}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setMapType((m) => (m === 'm' ? 'y' : 'm'));
          }}
          style={[styles.ctrlBtn, { backgroundColor: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)' }]}
        >
          <Ionicons name={mapType === 'm' ? 'layers-outline' : 'map-outline'} size={17} color={colors.black} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setCenter({ lat: 33.4, lng: 43.9 });
            setZoom(6);
          }}
          style={[styles.ctrlBtn, { backgroundColor: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)' }]}
        >
          <Ionicons name="locate" size={17} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Right Zoom In / Zoom Out Controls */}
      <View style={styles.zoomControls}>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setZoom((z) => Math.min(MAX_ZOOM, z + 1));
          }}
          style={[styles.ctrlBtn, { backgroundColor: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)' }]}
        >
          <Ionicons name="add" size={20} color={colors.black} />
        </TouchableOpacity>
        <View style={[styles.zoomBadge, { backgroundColor: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)' }]}>
          <Text style={{ fontSize: 10, fontWeight: '800', color: colors.gray500 }}>{zoom}x</Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setZoom((z) => Math.max(MIN_ZOOM, z - 1));
          }}
          style={[styles.ctrlBtn, { backgroundColor: isDark ? 'rgba(15,23,42,0.88)' : 'rgba(255,255,255,0.92)' }]}
        >
          <Ionicons name="remove" size={20} color={colors.black} />
        </TouchableOpacity>
      </View>

      {/* Google Attribution */}
      <View style={styles.googleBadge} pointerEvents="none">
        <Text style={{ fontSize: 9.5, fontWeight: '700', color: '#FFFFFF' }}>Google Maps</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 245,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  pinWrap: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  pinLabelText: {
    marginTop: 2,
    fontSize: 10.5,
    fontWeight: '800',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 3,
  },
  topControls: {
    position: 'absolute',
    top: 10,
    left: 10,
    gap: 6,
  },
  zoomControls: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    gap: 5,
    alignItems: 'center',
  },
  ctrlBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  zoomBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  googleBadge: {
    position: 'absolute',
    left: 10,
    bottom: 8,
    backgroundColor: 'rgba(15,23,42,0.7)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
});
