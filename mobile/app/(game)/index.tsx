import React, { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth }       from '@/context/AuthContext';
import { useWebSocket }  from '@/hooks/useWebSocket';
import { petApi, pearlApi } from '@/services/api';
import { wsService }     from '@/services/websocket';
import {
  useGameStore,
  selectPet,
  selectPearls,
} from '@/store/useGameStore';
import { BORDER_RADIUS, COLORS, SPACING } from '@/constants/theme';
import { GameHeader }    from '@/components/game/GameHeader';
import { PetAvatar }     from '@/components/game/PetAvatar';
import { StatBar }       from '@/components/game/StatBar';
import { ActionButton }  from '@/components/game/ActionButton';
import { PostItBoard }   from '@/components/game/PostItBoard';

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function GameScreen() {
  const { coupleId, token, signOut } = useAuth();

  const pet     = useGameStore(selectPet);
  const pearls  = useGameStore(selectPearls);
  const setPet  = useGameStore((s) => s.setPet);
  const setPearls = useGameStore((s) => s.setPearls);
  const patchPet  = useGameStore((s) => s.patchPet);

  // Opens the WS connection. Handles reconnection + AppState foreground restores.
  const { isConnected, partnerOnline } = useWebSocket({
    coupleId: coupleId!,
    token:    token!,
  });

  // ── Initial data load ────────────────────────────────────────────────────
  // REST gives us the snapshot; WS delivers real-time deltas on top of it.
  useEffect(() => {
    if (!coupleId || !token) return;
    Promise.all([
      petApi.getState(coupleId, token),
      pearlApi.getInventory(coupleId, token),
    ])
      .then(([petData, pearlData]) => {
        setPet(petData);
        setPearls(pearlData);
      })
      .catch((err) => console.error('[GameScreen] initial fetch:', err));
  }, [coupleId, token, setPet, setPearls]);

  // ── Interaction handlers ─────────────────────────────────────────────────
  // The Go Hub excludes the sender from its own broadcast, so we apply an
  // optimistic update locally to keep the UI responsive.

  const handleFeed = useCallback(() => {
    if (!wsService.send('PET_FED', { amount: 15 })) return;
    if (pet) patchPet({ hungerLevel: Math.min(100, pet.hungerLevel + 15) });
  }, [pet, patchPet]);

  const handlePet = useCallback(() => {
    if (!wsService.send('PET_PETTED', { amount: 10 })) return;
    if (pet) patchPet({ affectionLevel: Math.min(100, pet.affectionLevel + 10) });
  }, [pet, patchPet]);

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      <GameHeader
        totalPearls={pearls?.totalPearls}
        isConnected={isConnected}
        partnerOnline={partnerOnline}
        onSignOut={signOut}
      />

      {/* ── Pet zone — content-sized, does NOT flex ──────────────── */}
      <View style={styles.petZone}>
        <PetAvatar pet={pet} />

        <View style={styles.statsCard}>
          <StatBar
            label="HAMBRE"
            value={pet?.hungerLevel ?? 0}
            color={COLORS.hunger}
            icon="🍣"
          />
          <View style={styles.statDivider} />
          <StatBar
            label="CARIÑO"
            value={pet?.affectionLevel ?? 0}
            color={COLORS.affection}
            icon="💜"
          />
        </View>

        <View style={styles.actionsRow}>
          <ActionButton
            label="ALIMENTAR"
            icon="🍣"
            color={COLORS.hunger}
            onPress={handleFeed}
            disabled={!isConnected}
          />
          <ActionButton
            label="DAR CARIÑO"
            icon="💜"
            color={COLORS.affection}
            onPress={handlePet}
            disabled={!isConnected}
          />
        </View>
      </View>

      {/* ── Post-it board — flex:1 fills remaining space ─────────── */}
      <PostItBoard />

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

  // Pet zone: sized by content so PostItBoard gets the rest via flex:1.
  petZone: {
    paddingBottom: SPACING.md,
  },

  // Stats card
  statsCard: {
    marginHorizontal: SPACING.lg,
    backgroundColor: COLORS.bgCard,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  statDivider: {
    height: 1,
    backgroundColor: COLORS.border,
  },

  // Actions
  actionsRow: {
    flexDirection: 'row',
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    gap: SPACING.md,
  },
});
