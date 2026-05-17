import React, { useCallback } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

interface ActionButtonProps {
  label: string;
  icon: string;
  color: string;
  onPress: () => void;
  disabled?: boolean;
}

/**
 * Botón de acción con spring press feedback a 60 fps.
 * Se desactiva automáticamente cuando el WS está desconectado.
 */
export function ActionButton({
  label,
  icon,
  color,
  onPress,
  disabled = false,
}: ActionButtonProps) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    flex: 1,
  }));

  const handlePressIn = useCallback(() => {
    scale.value = withSpring(0.93, { damping: 16, stiffness: 300 });
  }, []);

  const handlePressOut = useCallback(() => {
    scale.value = withSpring(1.0, { damping: 12, stiffness: 200 });
  }, []);

  const activeColor = disabled ? COLORS.border : color;

  return (
    <Animated.View style={animStyle}>
      <TouchableOpacity
        style={[
          styles.button,
          {
            borderColor: activeColor,
            shadowColor: color,
          },
          disabled && styles.disabled,
        ]}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        disabled={disabled}
      >
        <Text style={styles.icon}>{icon}</Text>
        <Text style={[styles.label, { color: disabled ? COLORS.textMuted : color }]}>
          {label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: COLORS.bgCard,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1.5,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
    gap: SPACING.xs,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
  disabled: {
    opacity: 0.35,
  },
  icon: {
    fontSize: 30,
    lineHeight: 36,
  },
  label: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    textAlign: 'center',
  },
});
