import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

interface GameHeaderProps {
  totalPearls: number | null | undefined;
  isConnected: boolean;
  partnerOnline: boolean;
  onSignOut: () => void;
}

export function GameHeader({
  totalPearls,
  isConnected,
  partnerOnline,
  onSignOut,
}: GameHeaderProps) {
  const dotOpacity = useSharedValue(1);

  // Pulse the connection dot while connected.
  useEffect(() => {
    if (isConnected) {
      dotOpacity.value = withRepeat(
        withSequence(
          withTiming(0.25, { duration: 850 }),
          withTiming(1,    { duration: 850 }),
        ),
        -1,
        false,
      );
    } else {
      dotOpacity.value = 1;
    }
  }, [isConnected]);

  const pulseDotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
  }));

  return (
    <View style={styles.container}>

      {/* ── Perlas ──────────────────────────────────────────────── */}
      <View style={styles.pearlsSection}>
        <Text style={styles.pearlGlyph}>✦</Text>
        <Text style={styles.pearlCount}>
          {totalPearls != null ? totalPearls.toLocaleString() : '—'}
        </Text>
        <Text style={styles.pearlLabel}>PERLAS</Text>
      </View>

      {/* ── Indicadores de estado ────────────────────────────────── */}
      <View style={styles.indicators}>

        {/* WS connection */}
        <View style={styles.indicator}>
          <Animated.View
            style={[
              styles.dot,
              { backgroundColor: isConnected ? COLORS.success : COLORS.error },
              pulseDotStyle,
            ]}
          />
          <Text style={[
            styles.indicatorLabel,
            { color: isConnected ? COLORS.success : COLORS.error },
          ]}>
            {isConnected ? 'BASE' : 'SIN SEÑAL'}
          </Text>
        </View>

        {/* Partner online */}
        <View style={styles.indicator}>
          <Text style={styles.heartGlyph}>💜</Text>
          <View style={[
            styles.dot,
            { backgroundColor: partnerOnline ? COLORS.affection : COLORS.border },
          ]} />
        </View>

        {/* Sign out */}
        <TouchableOpacity
          onPress={onSignOut}
          style={styles.signOutBtn}
          activeOpacity={0.6}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.signOutGlyph}>◂</Text>
        </TouchableOpacity>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    backgroundColor: COLORS.bgCard,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  // Perlas
  pearlsSection: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.xs,
  },
  pearlGlyph: {
    fontSize: FONT_SIZE.md,
    color: COLORS.pearl,
    lineHeight: FONT_SIZE.lg + 4,
  },
  pearlCount: {
    fontSize: FONT_SIZE.lg,
    fontWeight: '800',
    color: COLORS.pearl,
    letterSpacing: 0.5,
  },
  pearlLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    letterSpacing: 2,
    fontWeight: '600',
    marginBottom: 2,
  },

  // Indicators row
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  indicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  indicatorLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  heartGlyph: {
    fontSize: FONT_SIZE.sm,
    lineHeight: FONT_SIZE.md + 2,
  },

  // Sign out
  signOutBtn: {
    paddingLeft: SPACING.xs,
  },
  signOutGlyph: {
    fontSize: FONT_SIZE.lg,
    color: COLORS.textMuted,
    lineHeight: FONT_SIZE.lg + 4,
  },
});
