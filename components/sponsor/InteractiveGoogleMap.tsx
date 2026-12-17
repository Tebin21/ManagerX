import React, { useMemo, useRef, useState } from 'react';
import {
  View,
  Image,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
  GestureResponderEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Text } from '@/components/ui/AppText';
import { useAppTheme } from '@/contexts/ThemeContext';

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
  customPin: CustomMapPin | null;
  radiusKm: number; // 0 = Full City
  lang: string | null;
  centerTarget?: { lat: number; lng: number; zoom?: number } | null;
  onToggleCity: (cityId: string) => void;
  onDropCustomPin: (pin: CustomMapPin) => void;
  onInteractionChange?: (interacting: boolean) => void;
}

const TILE_SIZE = 256;
const MIN_ZOOM = 5;
const MAX_ZOOM = 16;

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
  customPin,
  radiusKm,
  lang,
  centerTarget,
  onToggleCity,
  onDropCustomPin,
  onInteractionChange,
}: Props) {
  const { colors, isDark } = useAppTheme();

  // Default centered on Kurdistan / Northern Iraq
  const [center, setCenter] = useState({ lat: 35.8, lng: 44.2 });
  const [zoom, setZoom] = useState(6);
  const [mapType, setMapType] = useState<'m' | 'y'>('m'); // 'm' = Google Roadmap, 'y' = Google Hybrid Satellite
  const [size, setSize] = useState({ width: 320, height: 245 });
  const [dragOffset, setDragOffset] = useState({ dx: 0, dy: 0 });

  // Sync external centerTarget when user taps a city preset
  const lastTargetRef = useRef<string>('');
  if (centerTarget) {
    const key = `${centerTarget.lat},${centerTarget.lng},${centerTarget.zoom ?? ''}`;
    if (key !== lastTargetRef.current) {
      lastTargetRef.current = key;
      setCenter({ lat: centerTarget.lat, lng: centerTarget.lng });
      if (centerTarget.zoom) setZoom(centerTarget.zoom);
    }
  }

  const centerRef = useRef(center);
  centerRef.current = center;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const sizeRef = useRef(size);
  sizeRef.current = size;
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

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (tappedCity) {
      onToggleCity(tappedCity.id);
    } else if (nearestCity) {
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
          setDragOffset({ dx: gesture.dx, dy: gesture.dy });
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
          setCenter({
            lat: Math.max(-80, Math.min(80, nextLatLng.lat)),
            lng: nextLatLng.lng,
          });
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

  const hl = lang === 'ar' ? 'ar' : lang === 'ku' ? 'ckb' : 'en';
  const tiles: Array<{ key: string; left: number; top: number; url: string }> = [];
  for (let tx = minTx; tx <= maxTx; tx++) {
    const wrappedTx = ((tx % maxTileIdx) + maxTileIdx) % maxTileIdx;
    for (let ty = minTy; ty <= maxTy; ty++) {
      tiles.push({
        key: `${zoom}-${tx}-${ty}-${mapType}`,
        left: tx * TILE_SIZE - topLeftX,
        top: ty * TILE_SIZE - topLeftY,
        url: `https://mt1.google.com/vt/lyrs=${mapType}&hl=${hl}&x=${wrappedTx}&y=${ty}&z=${zoom}`,
      });
    }
  }

  const radiusPx = useMemo(() => {
    if (!customPin || radiusKm <= 0) return 0;
    const metersPerPx =
      (156543.03392 * Math.cos((customPin.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    return Math.max(14, Math.min(140, (radiusKm * 1000) / metersPerPx));
  }, [customPin, radiusKm, zoom]);

  return (
    <View
      style={[
        styles.container,
        {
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

      {/* City Pins Overlay */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {cities.map((c) => {
          const pos = latLngToWorldPx(c.lat, c.lng, zoom);
          const left = pos.x - topLeftX;
          const top = pos.y - topLeftY;
          if (left < -40 || left > size.width + 40 || top < -40 || top > size.height + 40) {
            return null;
          }
          const active = selectedIds.includes(c.id) || selectedIds.includes('all_iraq');
          return (
            <View
              key={c.id}
              style={[
                styles.pinWrap,
                {
                  left: left - 24,
                  top: top - 24,
                },
              ]}
            >
              <View
                style={[
                  styles.pinDot,
                  {
                    backgroundColor: active ? '#10B981' : '#334155',
                    borderColor: '#FFFFFF',
                    transform: [{ scale: active ? 1.2 : 0.9 }],
                  },
                ]}
              />
              <Text
                numberOfLines={1}
                style={[
                  styles.pinLabelText,
                  {
                    color: active
                      ? '#10B981'
                      : mapType === 'y'
                        ? '#FFFFFF'
                        : '#1E293B',
                    textShadowColor:
                      mapType === 'y' ? 'rgba(0,0,0,0.85)' : 'rgba(255,255,255,0.95)',
                  },
                ]}
              >
                {c.label}
              </Text>
            </View>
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
            setCenter({ lat: 35.8, lng: 44.2 });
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
