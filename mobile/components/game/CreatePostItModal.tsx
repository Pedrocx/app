import React, { useCallback, useState } from 'react';
import {
  Keyboard,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { wsService } from '@/services/websocket';
import {
  BORDER_RADIUS,
  COLORS,
  FONT_SIZE,
  POSTIT_COLORS,
  SPACING,
} from '@/constants/theme';

interface CreatePostItModalProps {
  visible: boolean;
  onClose: () => void;
}

const DEFAULT_COLOR = POSTIT_COLORS[0] as string;

export function CreatePostItModal({ visible, onClose }: CreatePostItModalProps) {
  const [content, setContent]           = useState('');
  const [selectedColor, setSelectedColor] = useState<string>(DEFAULT_COLOR);

  const reset = useCallback(() => {
    setContent('');
    setSelectedColor(DEFAULT_COLOR);
  }, []);

  const handleClose = useCallback(() => {
    reset();
    onClose();
  }, [reset, onClose]);

  const handleSave = useCallback(() => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const sent = wsService.send('POST_IT_CREATED', {
      content: trimmed,
      pos_x: 40,
      pos_y: 40,
      color: selectedColor,
    });
    if (sent) handleClose();
  }, [content, selectedColor, handleClose]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
      statusBarTranslucent
    >
      {/* Tap outside sheet → close */}
      <TouchableWithoutFeedback onPress={handleClose}>
        <View style={styles.overlay}>
          {/* Prevent touch-through on the sheet itself */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={styles.sheet}>

              {/* ── Header ──────────────────────────────────────── */}
              <View style={styles.header}>
                <Text style={styles.headerGlyph}>✦</Text>
                <Text style={styles.headerTitle}>NUEVA MISIÓN</Text>
                <TouchableOpacity
                  onPress={handleClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.closeGlyph}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* ── Text area ───────────────────────────────────── */}
              <TextInput
                style={styles.input}
                placeholder="Escribe tu mensaje a la base…"
                placeholderTextColor={COLORS.textMuted}
                value={content}
                onChangeText={setContent}
                multiline
                maxLength={200}
                autoFocus
                selectionColor={COLORS.primary}
                underlineColorAndroid="transparent"
                textAlignVertical="top"
              />

              {/* ── Color picker ─────────────────────────────────── */}
              <Text style={styles.colorLabel}>FRECUENCIA DE TRANSMISIÓN</Text>
              <View style={styles.colorRow}>
                {POSTIT_COLORS.map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[
                      styles.swatch,
                      { backgroundColor: color },
                      selectedColor === color && styles.swatchActive,
                    ]}
                    onPress={() => setSelectedColor(color)}
                    activeOpacity={0.75}
                  />
                ))}
              </View>

              {/* ── Send ─────────────────────────────────────────── */}
              <TouchableOpacity
                style={[styles.sendBtn, !content.trim() && styles.sendBtnDisabled]}
                onPress={handleSave}
                disabled={!content.trim()}
                activeOpacity={0.85}
              >
                <Text style={styles.sendBtnText}>► TRANSMITIR</Text>
              </TouchableOpacity>

            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.bgCard,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xxl,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 20,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerGlyph: {
    fontSize: FONT_SIZE.md,
    color: COLORS.pearl,
    lineHeight: FONT_SIZE.lg,
  },
  headerTitle: {
    flex: 1,
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: 3,
  },
  closeGlyph: {
    fontSize: FONT_SIZE.md,
    color: COLORS.textMuted,
  },

  // Text area
  input: {
    backgroundColor: COLORS.bgSurface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    fontSize: FONT_SIZE.md,
    color: COLORS.text,
    height: 110,
  },

  // Color picker
  colorLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 2,
    color: COLORS.secondary,
  },
  colorRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: COLORS.text,
    transform: [{ scale: 1.18 }],
  },

  // Send button
  sendBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: `${COLORS.primary}99`,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  sendBtnDisabled: {
    opacity: 0.38,
  },
  sendBtnText: {
    color: COLORS.text,
    fontSize: FONT_SIZE.sm,
    fontWeight: '800',
    letterSpacing: 2,
  },
});
