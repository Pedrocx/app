import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/api';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';

const CODE_LENGTH = 5;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function JoinScreen() {
  const { joinBase } = useAuth();
  const router       = useRouter();

  const [code,    setCode]    = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<TextInput>(null);

  // Shake animation for invalid code feedback
  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const shake = useCallback(() => {
    shakeX.value = withSequence(
      withTiming(-10, { duration: 60 }),
      withTiming( 10, { duration: 60 }),
      withTiming( -8, { duration: 55 }),
      withTiming(  8, { duration: 55 }),
      withTiming(  0, { duration: 50 }),
    );
  }, []);

  const handleChange = useCallback((text: string) => {
    setCode(text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH));
  }, []);

  const handleJoin = useCallback(async () => {
    Keyboard.dismiss();
    const trimmed = code.trim();
    if (trimmed.length < CODE_LENGTH) {
      shake();
      return;
    }
    setLoading(true);
    try {
      await joinBase(trimmed);
      // AuthGuard sees status='authenticated' and routes to /(game) automatically.
    } catch (e) {
      shake();
      let msg = 'Error de conexión. Intenta de nuevo.';
      if (e instanceof ApiError) {
        if (e.status === 404)    msg = 'Código no encontrado. Verifica con tu pareja.';
        else if (e.status === 409) msg = 'Esa base ya está completa.';
        else                     msg = `Error ${e.status}: ${e.message}`;
      }
      Alert.alert('No se pudo conectar', msg);
    } finally {
      setLoading(false);
    }
  }, [code, joinBase, shake]);

  const isReady = code.length === CODE_LENGTH && !loading;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.content}>

            {/* ── Header ────────────────────────────────────────────────── */}
            <View style={styles.header}>
              <Text style={styles.glyph}>🔮</Text>
              <Text style={styles.title}>UNIRSE A LA BASE</Text>
              <View style={styles.divider} />
              <Text style={styles.subtitle}>
                Introduce el código de 5 caracteres que te compartió tu compañero
              </Text>
            </View>

            {/* ── Code input ───────────────────────────────────────────── */}
            <Animated.View style={[styles.inputWrapper, shakeStyle]}>
              <TextInput
                ref={inputRef}
                style={styles.codeInput}
                placeholder="X X X X X"
                placeholderTextColor={COLORS.border}
                value={code}
                onChangeText={handleChange}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                maxLength={CODE_LENGTH}
                keyboardType="default"
                returnKeyType="done"
                onSubmitEditing={handleJoin}
                selectionColor={COLORS.secondary}
                underlineColorAndroid="transparent"
                editable={!loading}
              />
              <Text style={styles.counter}>
                {code.length} / {CODE_LENGTH}
              </Text>
            </Animated.View>

            {/* ── Submit ──────────────────────────────────────────────── */}
            <TouchableOpacity
              style={[styles.joinBtn, !isReady && styles.joinBtnDisabled]}
              onPress={handleJoin}
              disabled={!isReady}
              activeOpacity={0.85}
            >
              {loading
                ? <ActivityIndicator color={COLORS.text} />
                : <Text style={styles.joinBtnText}>► SINCRONIZAR CON LA BASE</Text>
              }
            </TouchableOpacity>

            {/* ── Back ────────────────────────────────────────────────── */}
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.back()}
              disabled={loading}
            >
              <Text style={styles.backBtnText}>◂ Volver</Text>
            </TouchableOpacity>

          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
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
  },
  flex: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
    gap: SPACING.xl,
  },

  // Header
  header: {
    alignItems: 'center',
    gap: SPACING.sm,
  },
  glyph: {
    fontSize: 52,
    lineHeight: 62,
  },
  title: {
    fontSize: FONT_SIZE.xl,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 3,
    textAlign: 'center',
  },
  divider: {
    width: 50,
    height: 2,
    backgroundColor: COLORS.secondary,
    borderRadius: 1,
  },
  subtitle: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: SPACING.sm,
  },

  // Code input
  inputWrapper: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  codeInput: {
    width: '100%',
    height: 80,
    backgroundColor: COLORS.bgCard,
    borderWidth: 2,
    borderColor: COLORS.secondary,
    borderRadius: BORDER_RADIUS.lg,
    textAlign: 'center',
    fontSize: 36,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 14,
    // Holographic glow
    shadowColor: COLORS.secondary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  counter: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.textMuted,
    letterSpacing: 1,
  },

  // Join button
  joinBtn: {
    backgroundColor: COLORS.secondary,
    borderRadius: BORDER_RADIUS.lg,
    paddingVertical: SPACING.md + 2,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${COLORS.secondary}88`,
    shadowColor: COLORS.secondary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  joinBtnDisabled: {
    opacity: 0.35,
  },
  joinBtnText: {
    color: COLORS.bg,
    fontSize: FONT_SIZE.sm,
    fontWeight: '900',
    letterSpacing: 2,
  },

  // Back
  backBtn: {
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  backBtnText: {
    color: COLORS.textMuted,
    fontSize: FONT_SIZE.sm,
    letterSpacing: 1,
  },
});
