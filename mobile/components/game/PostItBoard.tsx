import React, { useCallback, useState } from 'react';
import {
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useGameStore, selectPostItList } from '@/store/useGameStore';
import { wsService } from '@/services/websocket';
import { BORDER_RADIUS, COLORS, FONT_SIZE, SPACING } from '@/constants/theme';
import { DraggablePostIt } from './DraggablePostIt';
import { CreatePostItModal } from './CreatePostItModal';

export function PostItBoard() {
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [modalVisible, setModalVisible] = useState(false);

  const postIts   = useGameStore(selectPostItList);
  const movePostIt = useGameStore((s) => s.movePostIt);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBoardSize({ width, height });
  }, []);

  // Optimistic update + WS emit. The Go Hub excludes the sender from its own
  // POST_IT_MOVED broadcast, so we apply the move locally to stay responsive.
  const handleDrop = useCallback(
    (id: string, posX: number, posY: number) => {
      movePostIt(id, posX, posY);
      wsService.send('POST_IT_MOVED', {
        post_it_id: id,
        pos_x: Math.round(posX * 100) / 100,
        pos_y: Math.round(posY * 100) / 100,
      });
    },
    [movePostIt],
  );

  const boardReady = boardSize.width > 0 && boardSize.height > 0;

  return (
    <View style={styles.board} onLayout={handleLayout}>

      {/* ── Thin console-header strip ──────────────────────────────── */}
      <View style={styles.topBar} pointerEvents="none">
        <View style={styles.topBarDot} />
        <Text style={styles.topBarLabel}>◈  CONSOLA DE MANDO  ◈</Text>
        <View style={styles.topBarDot} />
      </View>

      {/* ── Post-its (only after onLayout gives us real dimensions) ── */}
      {boardReady && postIts.map((postIt) => (
        <DraggablePostIt
          key={postIt.id}
          postIt={postIt}
          boardWidth={boardSize.width}
          boardHeight={boardSize.height}
          onDrop={handleDrop}
        />
      ))}

      {/* ── Empty state ─────────────────────────────────────────────── */}
      {boardReady && postIts.length === 0 && (
        <View style={styles.empty} pointerEvents="none">
          <Text style={styles.emptyGlyph}>◈</Text>
          <Text style={styles.emptyTitle}>SIN MISIONES ACTIVAS</Text>
          <Text style={styles.emptySub}>Toca ✦ para escribir la primera nota</Text>
        </View>
      )}

      {/* ── FAB — always rendered on top ────────────────────────────── */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.fabGlyph}>✦</Text>
        <Text style={styles.fabLabel}>NOTA</Text>
      </TouchableOpacity>

      <CreatePostItModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    flex: 1,
    minHeight: 180,
    backgroundColor: COLORS.bgSurface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    // overflow:hidden clips dragged post-its at board edges (desired).
    // Android shadows are also clipped — acceptable trade-off.
    overflow: 'hidden',
  },

  // Thin decorative header
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    backgroundColor: `${COLORS.bgCard}CC`,
    borderBottomWidth: 1,
    borderBottomColor: `${COLORS.border}55`,
    zIndex: 150,
  },
  topBarDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.secondary,
    opacity: 0.5,
  },
  topBarLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 3,
  },

  // Empty state
  empty: {
    position: 'absolute',
    top: 22, // below topBar
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  emptyGlyph: {
    fontSize: FONT_SIZE.xl,
    color: COLORS.border,
  },
  emptyTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 3,
    color: COLORS.textMuted,
  },
  emptySub: {
    fontSize: 10,
    color: COLORS.border,
    letterSpacing: 0.5,
  },

  // FAB
  fab: {
    position: 'absolute',
    bottom: SPACING.lg,
    right: SPACING.lg,
    width: 56,
    height: 56,
    borderRadius: BORDER_RADIUS.full,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    zIndex: 200,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
    elevation: 12,
  },
  fabGlyph: {
    fontSize: 18,
    color: COLORS.text,
    lineHeight: 22,
  },
  fabLabel: {
    fontSize: 7,
    color: COLORS.text,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
});
