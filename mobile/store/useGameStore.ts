import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  PetState,
  PostIt,
  PearlInventory,
  ConnectionStatus,
  WSEventType,
  WSMessage,
  PostItMovedEvent,
} from '@/types';
import { snakeToCamel } from '@/utils/snakeToCamel';

// ============================================================
// State shape
// ============================================================

interface GameState {
  // --- Pet ---
  pet: PetState | null;

  // --- Post-its (keyed por ID para O(1) lookup/update) ---
  postIts: Record<string, PostIt>;

  // --- Economy ---
  pearls: PearlInventory | null;

  // --- Connection ---
  connectionStatus: ConnectionStatus;
  partnerOnline: boolean;

  // --- Session (set on login) ---
  currentUserId: string | null;
  coupleId: string | null;
}

// ============================================================
// Actions shape
// ============================================================

interface GameActions {
  // Session
  initialize: (coupleId: string, userId: string) => void;

  // Pet
  setPet: (pet: PetState) => void;
  patchPet: (partial: Partial<PetState>) => void;

  // Post-its
  setPostIts: (list: PostIt[]) => void;
  upsertPostIt: (postIt: PostIt) => void;
  patchPostIt: (id: string, partial: Partial<PostIt>) => void;
  movePostIt: (id: string, posX: number, posY: number) => void;
  removePostIt: (id: string) => void;

  // Economy
  setPearls: (inventory: PearlInventory) => void;

  // Connection
  setConnectionStatus: (status: ConnectionStatus) => void;
  setPartnerOnline: (online: boolean) => void;

  /**
   * handleWSMessage es el punto central de entrada de todos los mensajes
   * WebSocket entrantes. Lo llama el WebSocketService al recibir un frame.
   * Cada case actualiza el estado de Immer sin mutaciones externas.
   */
  handleWSMessage: (raw: string) => void;

  // Teardown
  reset: () => void;
}

// ============================================================
// Initial state
// ============================================================

const INITIAL_STATE: GameState = {
  pet: null,
  postIts: {},
  pearls: null,
  connectionStatus: 'disconnected',
  partnerOnline: false,
  currentUserId: null,
  coupleId: null,
};

// ============================================================
// Store
// ============================================================

export const useGameStore = create<GameState & GameActions>()(
  subscribeWithSelector(
    immer((set, get) => ({
      ...INITIAL_STATE,

      // --- Session ---

      initialize: (coupleId, userId) =>
        set((s) => {
          s.coupleId = coupleId;
          s.currentUserId = userId;
        }),

      // --- Pet ---

      setPet: (pet) =>
        set((s) => {
          s.pet = pet;
        }),

      patchPet: (partial) =>
        set((s) => {
          if (s.pet) Object.assign(s.pet, partial);
        }),

      // --- Post-its ---

      setPostIts: (list) =>
        set((s) => {
          s.postIts = list.reduce<Record<string, PostIt>>((acc, p) => {
            acc[p.id] = p;
            return acc;
          }, {});
        }),

      upsertPostIt: (postIt) =>
        set((s) => {
          s.postIts[postIt.id] = postIt;
        }),

      patchPostIt: (id, partial) =>
        set((s) => {
          if (s.postIts[id]) Object.assign(s.postIts[id], partial);
        }),

      // movePostIt existe como acción separada porque es la operación
      // más frecuente (drag gestures) y merece el path más corto.
      movePostIt: (id, posX, posY) =>
        set((s) => {
          const p = s.postIts[id];
          if (p) {
            p.posX = posX;
            p.posY = posY;
          }
        }),

      removePostIt: (id) =>
        set((s) => {
          delete s.postIts[id];
        }),

      // --- Economy ---

      setPearls: (inventory) =>
        set((s) => {
          s.pearls = inventory;
        }),

      // --- Connection ---

      setConnectionStatus: (status) =>
        set((s) => {
          s.connectionStatus = status;
        }),

      setPartnerOnline: (online) =>
        set((s) => {
          s.partnerOnline = online;
        }),

      // --- WebSocket message router ---

      handleWSMessage: (raw) => {
        let msg: WSMessage;
        try {
          // Apply snakeToCamel here because WS messages bypass the api.ts interceptor.
          // The Go backend serializes all fields in snake_case (couple_id, hunger_level, etc.).
          msg = snakeToCamel(JSON.parse(raw) as unknown) as WSMessage;
        } catch {
          console.error('[GameStore] Failed to parse WS message:', raw);
          return;
        }

        const { event, payload } = msg;
        const store = get();

        switch (event as WSEventType) {
          case 'PET_FED':
          case 'PET_PETTED':
          case 'PET_STATE_UPDATE':
            store.patchPet(payload as Partial<PetState>);
            break;

          case 'POST_IT_CREATED':
            store.upsertPostIt(payload as PostIt);
            break;

          case 'POST_IT_UPDATED':
            store.upsertPostIt(payload as PostIt);
            break;

          case 'POST_IT_MOVED': {
            const { postItId, posX, posY } = payload as PostItMovedEvent;
            store.movePostIt(postItId, posX, posY);
            break;
          }

          case 'POST_IT_DELETED': {
            const { id } = payload as { id: string };
            store.removePostIt(id);
            break;
          }

          case 'PEARLS_UPDATED':
            store.setPearls(payload as PearlInventory);
            break;

          case 'USER_CONNECTED':
            store.setPartnerOnline(true);
            break;

          case 'USER_DISCONNECTED':
            store.setPartnerOnline(false);
            break;

          case 'ERROR':
            console.warn('[GameStore] Server error:', payload);
            break;

          default:
            console.warn('[GameStore] Unknown WS event:', event);
        }
      },

      // --- Teardown ---

      reset: () => set(() => ({ ...INITIAL_STATE })),
    }))
  )
);

// ============================================================
// Derived selectors (memoized con Zustand subscribeWithSelector)
// Úsalos en los componentes para evitar re-renders innecesarios.
// ============================================================

export const selectPet         = (s: GameState & GameActions) => s.pet;
export const selectPostItList  = (s: GameState & GameActions) =>
  Object.values(s.postIts).sort((a, b) => a.zIndex - b.zIndex);
export const selectPearls      = (s: GameState & GameActions) => s.pearls;
export const selectIsConnected = (s: GameState & GameActions) =>
  s.connectionStatus === 'connected';
export const selectPartnerOnline = (s: GameState & GameActions) => s.partnerOnline;
