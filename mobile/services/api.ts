import type {
  Couple,
  PetState,
  PostIt,
  PearlInventory,
  CreateBaseResponse,
  JoinBaseResponse,
} from '@/types';
import { snakeToCamel } from '@/utils/snakeToCamel';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8080'; // 10.0.2.2 = localhost en emulador Android

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// ---------------------------------------------------------------------------
// Error tipado — exportado para que los handlers de UI puedan hacer instanceof
// ---------------------------------------------------------------------------

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// ---------------------------------------------------------------------------
// Cliente HTTP base
// Desempaqueta el sobre {"data": ...} que el backend siempre devuelve
// y transforma las claves de snake_case a camelCase (via utils/snakeToCamel).
// ---------------------------------------------------------------------------

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    // El backend devuelve {"error": "..."} en fallos; extraemos el mensaje.
    let errMsg = response.statusText;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) errMsg = errBody.error;
    } catch {
      // ignore parse failure
    }
    throw new ApiError(response.status, errMsg);
  }

  if (response.status === 204) return undefined as T;

  // Desempaqueta el sobre estándar {"data": {...}} y convierte a camelCase.
  const envelope = (await response.json()) as { data: unknown };
  return snakeToCamel(envelope.data) as T;
}

// ---------------------------------------------------------------------------
// Auth API  (frictionless — no email/password)
// ---------------------------------------------------------------------------

export const authApi = {
  createBase: () =>
    request<CreateBaseResponse>('POST', '/auth/create-base'),

  joinBase: (inviteCode: string) =>
    request<JoinBaseResponse>('POST', '/auth/join-base', { invite_code: inviteCode }),
};

// ---------------------------------------------------------------------------
// Couples API
// ---------------------------------------------------------------------------

export const coupleApi = {
  create: (name: string, token: string) =>
    request<Couple>('POST', '/couples', { name }, token),

  join: (inviteCode: string, token: string) =>
    request<Couple>('POST', '/couples/join', { invite_code: inviteCode }, token),

  getMyCouple: (token: string) =>
    request<Couple>('GET', '/couples/me', undefined, token),
};

// ---------------------------------------------------------------------------
// Pet API
// ---------------------------------------------------------------------------

export const petApi = {
  getState: (coupleId: string, token: string) =>
    request<PetState>('GET', `/couples/${coupleId}/pet`, undefined, token),
};

// ---------------------------------------------------------------------------
// Post-its API  (REST fallback; la interacción en tiempo real va por WS)
// ---------------------------------------------------------------------------

export const postitApi = {
  list: (coupleId: string, token: string) =>
    request<PostIt[]>('GET', `/couples/${coupleId}/post-its`, undefined, token),
};

// ---------------------------------------------------------------------------
// Pearls API
// ---------------------------------------------------------------------------

export const pearlApi = {
  getInventory: (coupleId: string, token: string) =>
    request<PearlInventory>('GET', `/couples/${coupleId}/pearls`, undefined, token),
};
