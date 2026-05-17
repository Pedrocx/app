import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/api';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function LandingScreen() {
  const { createBase } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(false);

  const scaleCreate = useSharedValue(1);
  const scaleJoin   = useSharedValue(1);

  const createStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleCreate.value }],
    flex: 1,
  }));
  const joinStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scaleJoin.value }],
    flex: 1,
  }));

  const handleCreateBase = useCallback(async () => {
    setLoading(true);
    try {
      await createBase();
      // AuthGuard in _layout.tsx sees status='waiting' and routes automatically.
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Error de conexión. Intenta de nuevo.';
      Alert.alert('Error de transmisión', msg);
    } finally {
      setLoading(false);
    }
  }, [createBase]);

  const handleJoinBase = useCallback(() => {
    router.push('/(auth)/join');
  }, [router]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>

      {/* ── Logotipo ────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.starGlyph}>✦ ◈ ✦</Text>
        <Text style={styles.baseLabel}>LA BASE REBELDE DE</Text>
        <Text style={styles.title}>KUROMI{'\n'}CAT</Text>
        <View style={styles.divider} />
        <Text style={styles.subtitle}>SISTEMA DE EMPAREJAMIENTO CUÁNTICO</Text>
      </View>

      {/* ── Botones principales ──────────────────────────────────────────── */}
      <View style={styles.buttonsArea}>

        {/* INICIAR NUEVA BASE */}
        <Animated.View style={createStyle}>
          <TouchableOpacity
            style={[styles.bigBtn, styles.bigBtnPrimary]}
            onPress={handleCreateBase}
            disabled={loading}
            activeOpacity={1}
            onPressIn={() => { scaleCreate.value = withSpring(0.96, { damping: 18 }); }}
            onPressOut={() => { scaleCreate.value = withSpring(1.0,  { damping: 14 }); }}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.text} size="large" />
            ) : (
              <>
                <Text style={styles.btnEmoji}>🚀</Text>
                <Text style={styles.btnTitle}>INICIAR{'\n'}NUEVA BASE</Text>
                <Text style={styles.btnDesc}>
                  Crea el cuartel y genera el código de acceso para tu pareja
                </Text>
              </>
            )}
          </TouchableOpacity>
        </Animated.View>

        {/* Separador */}
        <View style={styles.orRow}>
          <View style={styles.orLine} />
          <Text style={styles.orText}>◈</Text>
          <View style={styles.orLine} />
        </View>

        {/* UNIRME A MI PAREJA */}
        <Animated.View style={joinStyle}>
          <TouchableOpacity
            style={[styles.bigBtn, styles.bigBtnSecondary]}
            onPress={handleJoinBase}
            disabled={loading}
            activeOpacity={1}
            onPressIn={() => { scaleJoin.value = withSpring(0.96, { damping: 18 }); }}
            onPressOut={() => { scaleJoin.value = withSpring(1.0,  { damping: 14 }); }}
          >
            <Text style={styles.btnEmoji}>🔮</Text>
            <Text style={[styles.btnTitle, { color: COLORS.secondary }]}>
              UNIRME A{'\n'}MI PAREJA
            </Text>
            <Text style={styles.btnDesc}>
              Introduce el código que te compartió tu compañero de galaxia
            </Text>
          </TouchableOpacity>
        </Animated.View>

      </View>

      {/* ── Footer ──────────────────────────────────────────────────────── */}
      <Text style={styles.footer}>◈  FUERZA Y MIAU  ◈</Text>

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
  },

  // Header / logo
  header: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
  },
  starGlyph: {
    fontSize: FONT_SIZE.lg,
    color: COLORS.secondary,
    letterSpacing: 8,
    marginBottom: SPACING.sm,
  },
  baseLabel: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    letterSpacing: 4,
    fontWeight: '600',
  },
  title: {
    fontSize: 48,
    fontWeight: '900',
    color: COLORS.text,
    textAlign: 'center',
    lineHeight: 52,
    letterSpacing: 3,
    marginTop: SPACING.xs,
  },
  divider: {
    width: 60,
    height: 2,
    backgroundColor: COLORS.primary,
    marginVertical: SPACING.sm,
    borderRadius: 1,
  },
  subtitle: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.secondary,
    letterSpacing: 2,
    fontWeight: '500',
  },

  // Big buttons area
  buttonsArea: {
    flex: 1,
    gap: SPACING.md,
  },
  bigBtn: {
    flex: 1,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
    // Glow shadow
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  bigBtnPrimary: {
    backgroundColor: `${COLORS.primary}22`,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
  },
  bigBtnSecondary: {
    backgroundColor: `${COLORS.secondary}11`,
    borderColor: COLORS.secondary,
    shadowColor: COLORS.secondary,
  },
  btnEmoji: {
    fontSize: 48,
    lineHeight: 58,
  },
  btnTitle: {
    fontSize: FONT_SIZE.xl,
    fontWeight: '900',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: 2,
    lineHeight: FONT_SIZE.xl + 6,
  },
  btnDesc: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.md,
  },

  // OR separator
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  orText: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.md,
  },

  // Footer
  footer: {
    textAlign: 'center',
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.xs,
    letterSpacing: 3,
    paddingBottom: SPACING.md,
  },
});
