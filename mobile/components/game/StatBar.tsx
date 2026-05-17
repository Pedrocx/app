import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

interface StatBarProps {
  label: string;
  value: number; // 0–100
  color: string;
  icon: string;
}

/**
 * Barra de estadística animada a 60 fps vía Reanimated.
 * Cada vez que `value` cambia (por evento WS), el fill hace un spring
 * hacia el nuevo valor — sin re-renders costosos del JS thread.
 */
export function StatBar({ label, value, color, icon }: StatBarProps) {
  // Shared value vive en el UI thread; el spring nunca bloquea JS.
  const fillPct = useSharedValue(value);

  useEffect(() => {
    fillPct.value = withSpring(value, { damping: 14, stiffness: 90 });
  }, [value]);

  // Width as a percentage string — valid in RN's layout system.
  const fillStyle = useAnimatedStyle(() => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    width: `${fillPct.value}%` as any,
  }));

  const displayValue = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <View style={styles.wrapper}>
      <View style={styles.labelRow}>
        <Text style={styles.icon}>{icon}</Text>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.valueText, { color }]}>{displayValue}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { backgroundColor: color }, fillStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: SPACING.xs,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  icon: {
    fontSize: FONT_SIZE.sm,
    lineHeight: FONT_SIZE.md + 2,
  },
  label: {
    flex: 1,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 2,
    color: COLORS.textMuted,
  },
  valueText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    minWidth: 28,
    textAlign: 'right',
    letterSpacing: 0.5,
  },
  track: {
    height: 10,
    backgroundColor: COLORS.bgSurface,
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  fill: {
    height: '100%',
    borderRadius: BORDER_RADIUS.full,
  },
});
