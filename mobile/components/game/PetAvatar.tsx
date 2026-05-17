import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';
import type { PetMood, PetState } from '@/types';

// ---------------------------------------------------------------------------
// Mood → visual config
// ---------------------------------------------------------------------------

const MOOD_CONFIG: Record<PetMood, { emoji: string; label: string; color: string }> = {
  happy:   { emoji: '😸', label: '¡Feliz y satisfecha!',  color: COLORS.accent },
  neutral: { emoji: '🐱', label: 'Tranquila...',           color: COLORS.secondary },
  sad:     { emoji: '😿', label: 'Se siente sola...',      color: COLORS.textMuted },
  hungry:  { emoji: '😾', label: '¡Tiene hambre!',         color: COLORS.hunger },
  loved:   { emoji: '😻', label: '¡Llena de amor!',        color: COLORS.affection },
  playful: { emoji: '🐈', label: '¡Quiere jugar!',         color: COLORS.xp },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

interface PetAvatarProps {
  pet: PetState | null;
}

export function PetAvatar({ pet }: PetAvatarProps) {
  const scale    = useSharedValue(1);
  const prevMood = useRef<PetMood | null>(null);

  // Pulse animation whenever the mood changes (WS update arrives).
  useEffect(() => {
    if (!pet?.mood || pet.mood === prevMood.current) return;
    prevMood.current = pet.mood;

    scale.value = withSequence(
      withTiming(1.18, { duration: 160, easing: Easing.out(Easing.cubic) }),
      withTiming(1.00, { duration: 260, easing: Easing.inOut(Easing.cubic) }),
    );
  }, [pet?.mood]);

  const avatarAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // ── Loading state ────────────────────────────────────────────────────────

  if (!pet) {
    return (
      <View style={styles.container}>
        <Text style={styles.topGlyph}>◈ ✦ ◈</Text>
        <View style={[styles.avatarOuter, { borderColor: `${COLORS.border}` }]}>
          <View style={[styles.avatarRing, { borderColor: COLORS.border }]}>
            <Text style={styles.emoji}>🐱</Text>
          </View>
        </View>
        <Text style={styles.name}>― ― ―</Text>
        <Text style={[styles.moodLabel, { color: COLORS.textMuted }]}>
          Iniciando enlace cuántico…
        </Text>
      </View>
    );
  }

  // ── Pet loaded ───────────────────────────────────────────────────────────

  const mood = MOOD_CONFIG[pet.mood] ?? MOOD_CONFIG.neutral;

  // XP progress is already within-level (0-99) thanks to backend's AddXP logic.
  const xpPercent = Math.max(0, Math.min(100, pet.experiencePoints));

  return (
    <View style={styles.container}>
      <Text style={styles.topGlyph}>◈ ✦ ◈</Text>

      {/* Double-ring with mood glow */}
      <Animated.View style={avatarAnimStyle}>
        <View style={[styles.avatarOuter, { borderColor: `${mood.color}44` }]}>
          <View style={[
            styles.avatarRing,
            {
              borderColor: mood.color,
              backgroundColor: `${mood.color}0D`,
              shadowColor: mood.color,
            },
          ]}>
            <Text style={styles.emoji}>{mood.emoji}</Text>
          </View>
        </View>
      </Animated.View>

      {/* Name */}
      <Text style={styles.name}>{pet.name.toUpperCase()}</Text>

      {/* Mood */}
      <Text style={[styles.moodLabel, { color: mood.color }]}>{mood.label}</Text>

      {/* Level + XP mini-bar */}
      <View style={styles.xpRow}>
        <Text style={styles.levelBadge}>NIV. {pet.level}</Text>
        <View style={styles.xpTrack}>
          {/* Static bar — XP changes less frequently than hunger/affection */}
          <View style={[styles.xpFill, { width: `${xpPercent}%` as any }]} />
        </View>
        <Text style={styles.xpText}>{pet.experiencePoints} XP</Text>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const AVATAR_SIZE = 128;
const OUTER_SIZE  = AVATAR_SIZE + 18;

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
  },
  topGlyph: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.secondary,
    letterSpacing: 8,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },

  // Avatar rings
  avatarOuter: {
    width: OUTER_SIZE,
    height: OUTER_SIZE,
    borderRadius: OUTER_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarRing: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    // iOS colored shadow (simulates glow); Android uses elevation for depth only
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 18,
    elevation: 8,
  },
  emoji: {
    fontSize: 64,
    lineHeight: 78,
    textAlign: 'center',
  },

  // Name & mood
  name: {
    fontSize: FONT_SIZE.xl,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 4,
    marginTop: SPACING.xs,
  },
  moodLabel: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '500',
    letterSpacing: 0.5,
  },

  // XP row
  xpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    width: '100%',
    paddingHorizontal: SPACING.xl,
    marginTop: SPACING.xs,
  },
  levelBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.xp,
    letterSpacing: 1,
    minWidth: 50,
  },
  xpTrack: {
    flex: 1,
    height: 4,
    backgroundColor: COLORS.bgSurface,
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLORS.xp,
    borderRadius: BORDER_RADIUS.full,
  },
  xpText: {
    fontSize: 10,
    color: COLORS.xp,
    fontWeight: '700',
    letterSpacing: 0.5,
    minWidth: 50,
    textAlign: 'right',
  },
});
