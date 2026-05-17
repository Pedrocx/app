import React, { useCallback, useEffect, useRef } from 'react';
import {
  Alert,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '@/context/AuthContext';
import { coupleApi, ApiError } from '@/services/api';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

const POLL_INTERVAL_MS = 3_000;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function WaitingScreen() {
  const { token, coupleId, inviteCode, onPartnerJoined, signOut } = useAuth();
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Animations ───────────────────────────────────────────────────────────

  // Code glow pulse
  const glowOpacity = useSharedValue(0.4);
  const dotScale    = useSharedValue(1);

  useEffect(() => {
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(1,   { duration: 900 }),
        withTiming(0.4, { duration: 900 }),
      ),
      -1,
      false,
    );
    dotScale.value = withRepeat(
      withSequence(
        withTiming(1.4, { duration: 600 }),
        withTiming(1.0, { duration: 600 }),
      ),
      -1,
      true,
    );
  }, []);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: dotScale.value }],
  }));

  // ── Polling ──────────────────────────────────────────────────────────────

  const checkPartner = useCallback(async () => {
    if (!token || !coupleId) return;
    try {
      const couple = await coupleApi.getMyCouple(token);
      if (couple.userBId) {
        // Partner joined! Clear polling and let AuthGuard redirect to game.
        if (pollingRef.current) clearInterval(pollingRef.current);
        await onPartnerJoined();
      }
    } catch (e) {
      // Network hiccup — silently retry next interval.
      if (e instanceof ApiError && e.status === 401) {
        // Token expired — sign out.
        if (pollingRef.current) clearInterval(pollingRef.current);
        await signOut();
      }
    }
  }, [token, coupleId, onPartnerJoined, signOut]);

  useEffect(() => {
    // Immediate first check, then every POLL_INTERVAL_MS.
    checkPartner();
    pollingRef.current = setInterval(checkPartner, POLL_INTERVAL_MS);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [checkPartner]);

  // ── Share ────────────────────────────────────────────────────────────────

  const handleShare = useCallback(async () => {
    if (!inviteCode) return;
    try {
      await Share.share({
        message: `¡Únete a mi Base Rebelde de Kuromi-Cat! 🐱✦\nCódigo: ${inviteCode}`,
        title: 'La Base Rebelde de Kuromi-Cat',
      });
    } catch {
      // User cancelled share sheet — not an error.
    }
  }, [inviteCode]);

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.starGlyph}>◈  🐱  ◈</Text>
        <Text style={styles.title}>BASE ESTABLECIDA</Text>
        <Text style={styles.subtitle}>
          Comparte el código con tu compañero de galaxia
        </Text>
      </View>

      {/* ── Invite code display ─────────────────────────────────────────── */}
      <View style={styles.codeContainer}>
        <Text style={styles.codeLabel}>◈  CÓDIGO DE TRANSMISIÓN  ◈</Text>

        <View style={styles.codeBox}>
          {/* Animated glow behind the code */}
          <Animated.View style={[styles.codeGlow, glowStyle]} />
          <Text style={styles.codeText} selectable>
            {inviteCode ?? '— — —'}
          </Text>
        </View>

        <Text style={styles.codeHint}>
          Válido hasta que tu pareja se una · Sensible a mayúsculas
        </Text>
      </View>

      {/* ── Waiting indicator ───────────────────────────────────────────── */}
      <View style={styles.waitingRow}>
        <Animated.View style={[styles.waitingDot, dotStyle]} />
        <Text style={styles.waitingText}>
          Esperando señal cuántica de tu pareja…
        </Text>
      </View>

      {/* ── Actions ─────────────────────────────────────────────────────── */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.shareBtn}
          onPress={handleShare}
          activeOpacity={0.85}
        >
          <Text style={styles.shareBtnIcon}>◈</Text>
          <Text style={styles.shareBtnText}>COMPARTIR CÓDIGO</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => {
            Alert.alert(
              'Cancelar base',
              '¿Seguro? Tendrás que empezar de nuevo.',
              [
                { text: 'No, quedarme', style: 'cancel' },
                { text: 'Sí, cancelar', style: 'destructive', onPress: signOut },
              ],
            );
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelBtnText}>◂ Cancelar y volver</Text>
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'space-between',
    paddingBottom: SPACING.lg,
  },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    gap: SPACING.sm,
  },
  starGlyph: {
    fontSize: FONT_SIZE.xl,
    color: COLORS.success,
    letterSpacing: 6,
  },
  title: {
    fontSize: FONT_SIZE.xxl,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 3,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.md,
  },

  // Code display
  codeContainer: {
    alignItems: 'center',
    gap: SPACING.md,
  },
  codeLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.pearl,
    letterSpacing: 3,
  },
  codeBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.bgCard,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: `${COLORS.pearl}55`,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.xxl,
    width: '100%',
    overflow: 'hidden',
  },
  codeGlow: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: `${COLORS.pearl}18`,
    borderRadius: BORDER_RADIUS.lg,
  },
  codeText: {
    fontSize: 52,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 12,
    // Holographic text shadow
    textShadowColor: COLORS.secondary,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  codeHint: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    textAlign: 'center',
    letterSpacing: 0.5,
  },

  // Waiting indicator
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  waitingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
  },
  waitingText: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    letterSpacing: 0.3,
  },

  // Action buttons
  actions: {
    gap: SPACING.md,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.md + 2,
    borderWidth: 1,
    borderColor: `${COLORS.primary}99`,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  shareBtnIcon: {
    fontSize: FONT_SIZE.md,
    color: COLORS.pearl,
  },
  shareBtnText: {
    color: COLORS.text,
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    letterSpacing: 2,
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  cancelBtnText: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.sm,
    letterSpacing: 1,
  },
});
