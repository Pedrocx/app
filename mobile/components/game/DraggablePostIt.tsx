import React, { useCallback, useEffect } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BORDER_RADIUS, FONT_SIZE, SPACING } from '@/constants/theme';
import { clampToBoard, pctToPixel, pixelToPct } from '@/utils/coordinates';
import type { PostIt } from '@/types';

export const POST_IT_W = 148;
export const POST_IT_H = 120;

interface DraggablePostItProps {
  postIt: PostIt;
  boardWidth: number;
  boardHeight: number;
  onDrop: (id: string, posX: number, posY: number) => void;
}

export function DraggablePostIt({
  postIt,
  boardWidth,
  boardHeight,
  onDrop,
}: DraggablePostItProps) {
  // SharedValues live on the UI thread — position in pixels (top-left origin).
  const translateX = useSharedValue(pctToPixel(postIt.posX, boardWidth));
  const translateY = useSharedValue(pctToPixel(postIt.posY, boardHeight));
  const scale      = useSharedValue(1);
  // Flag that prevents WS-driven springs from fighting an active gesture.
  const isGesturing = useSharedValue(false);
  const startX      = useSharedValue(0);
  const startY      = useSharedValue(0);

  // Sync from Zustand when posX/posY change (WS update from partner or board
  // resize). We read isGesturing.value from the JS thread; by the time
  // Zustand re-renders this component after onDrop, the gesture has already
  // set isGesturing = false on the UI thread via runOnJS sequencing.
  useEffect(() => {
    if (boardWidth <= 0 || boardHeight <= 0 || isGesturing.value) return;
    translateX.value = withSpring(pctToPixel(postIt.posX, boardWidth), {
      damping: 18, stiffness: 160,
    });
    translateY.value = withSpring(pctToPixel(postIt.posY, boardHeight), {
      damping: 18, stiffness: 160,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postIt.posX, postIt.posY, boardWidth, boardHeight]);

  const handleDrop = useCallback(
    (pctX: number, pctY: number) => onDrop(postIt.id, pctX, pctY),
    [onDrop, postIt.id],
  );

  const pan = Gesture.Pan()
    .onBegin(() => {
      isGesturing.value = true;
      startX.value = translateX.value;
      startY.value = translateY.value;
      scale.value = withSpring(1.07, { damping: 16, stiffness: 260 });
    })
    .onUpdate((e) => {
      // Direct assignment overrides any in-flight spring from a concurrent WS update.
      translateX.value = startX.value + e.translationX;
      translateY.value = startY.value + e.translationY;
    })
    .onEnd(() => {
      const clamped = clampToBoard(
        translateX.value, translateY.value,
        boardWidth, boardHeight,
        POST_IT_W, POST_IT_H,
      );
      translateX.value = withSpring(clamped.x, { damping: 20, stiffness: 200 });
      translateY.value = withSpring(clamped.y, { damping: 20, stiffness: 200 });
      scale.value = withSpring(1.0, { damping: 16, stiffness: 200 });
      isGesturing.value = false;
      runOnJS(handleDrop)(
        pixelToPct(clamped.x, boardWidth),
        pixelToPct(clamped.y, boardHeight),
      );
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    zIndex:    isGesturing.value ? 100 : postIt.zIndex,
    elevation: isGesturing.value ? 16  : 4,
    shadowOpacity: isGesturing.value ? 0.45 : 0.22,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          styles.note,
          { backgroundColor: postIt.color, shadowColor: postIt.color },
          animStyle,
        ]}
      >
        <Text style={styles.content} numberOfLines={5}>
          {postIt.content}
        </Text>
        {postIt.isPinned && <Text style={styles.pin}>📌</Text>}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  note: {
    position: 'absolute',
    width: POST_IT_W,
    height: POST_IT_H,
    borderRadius: BORDER_RADIUS.sm + 1,
    padding: SPACING.sm,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 10,
  },
  content: {
    flex: 1,
    fontSize: FONT_SIZE.sm,
    color: '#1A1A28',
    fontWeight: '500',
    lineHeight: 18,
  },
  pin: {
    fontSize: 10,
    textAlign: 'right',
    lineHeight: 14,
  },
});
