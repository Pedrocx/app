// ============================================================
// La Base Rebelde de Kuromi-Cat — Domain Types (Frontend)
// Espejean los modelos de domain/models.go y domain/events.go del backend.
// ============================================================

// ---------------------------------------------------------------------------
// Core domain types
// ---------------------------------------------------------------------------

export type PetMood = 'happy' | 'neutral' | 'sad' | 'hungry' | 'loved' | 'playful';

export interface User {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Couple {
  id: string;
  name: string | null;
  inviteCode: string;
  userAId: string;
  userBId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PetState {
  id: string;
  coupleId: string;
  name: string;
  hungerLevel: number;      // [0, 100]
  affectionLevel: number;   // [0, 100]
  lastFedAt: string | null;
  lastPettedAt: string | null;
  mood: PetMood;
  experiencePoints: number;
  level: number;
  createdAt: string;
  updatedAt: string;
}

export interface PostIt {
  id: string;
  coupleId: string;
  authorId: string;
  content: string;
  posX: number;     // porcentaje relativo [0.000 – 100.000]
  posY: number;     // porcentaje relativo [0.000 – 100.000]
  color: string;    // hex #RRGGBB
  zIndex: number;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PearlInventory {
  id: string;
  coupleId: string;
  totalPearls: number;
  userAEarned: number;
  userBEarned: number;
  updatedAt: string;
}

export interface PearlTransaction {
  id: string;
  coupleId: string;
  userId: string;
  amount: number;
  reason: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// WebSocket protocol types
// ---------------------------------------------------------------------------

export type WSEventType =
  | 'PET_FED'
  | 'PET_PETTED'
  | 'PET_STATE_UPDATE'
  | 'POST_IT_CREATED'
  | 'POST_IT_UPDATED'
  | 'POST_IT_DELETED'
  | 'POST_IT_MOVED'
  | 'PEARLS_UPDATED'
  | 'USER_CONNECTED'
  | 'USER_DISCONNECTED'
  | 'ERROR';

export interface WSMessage<TPayload = unknown> {
  event: WSEventType;
  coupleId: string;
  userId: string;
  payload: TPayload;
  timestamp: string;
}

// Payloads de mensajes salientes (cliente → servidor)
export interface FeedPetPayload   { amount: number }
export interface PetPetPayload    { amount: number }

export interface CreatePostItPayload {
  content: string;
  posX: number;
  posY: number;
  color: string;
}

export interface MovePostItPayload {
  postItId: string;
  posX: number;
  posY: number;
}

export interface UpdatePostItPayload {
  postItId: string;
  content?: string;
  color?: string;
  isPinned?: boolean;
}

export interface DeletePostItPayload {
  postItId: string;
}

// Payload del evento POST_IT_MOVED entrante (ya transformado por snakeToCamel)
export interface PostItMovedEvent {
  postItId: string;
  posX: number;
  posY: number;
}

// ---------------------------------------------------------------------------
// UI / navigation types
// ---------------------------------------------------------------------------

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface AuthSession {
  userId: string;
  coupleId: string;
  token: string;
}

// Frictionless auth response shapes (after snakeToCamel transform)
export interface CreateBaseResponse {
  token: string;
  userId: string;
  coupleId: string;
  inviteCode: string;
}

export interface JoinBaseResponse {
  token: string;
  userId: string;
  coupleId: string;
}
