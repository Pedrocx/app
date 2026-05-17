import type { Couple, PetState, PostIt, PearlInventory, AuthSession, User } from '@/types';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8080';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  token?: string
): Promise<T> {
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(response.status, text || response.statusText);
  }

  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthSession>('POST', '/auth/login', { email, password }),

  register: (username: string, email: string, password: string) =>
    request<{ user: User; session: AuthSession }>('POST', '/auth/register', {
      username,
      email,
      password,
    }),
};

// ---------------------------------------------------------------------------
// Couples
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
// Pet
// ---------------------------------------------------------------------------

export const petApi = {
  getState: (coupleId: string, token: string) =>
    request<PetState>('GET', `/couples/${coupleId}/pet`, undefined, token),
};

// ---------------------------------------------------------------------------
// Post-its (REST fallback — la interacción en tiempo real va por WS)
// ---------------------------------------------------------------------------

export const postitApi = {
  list: (coupleId: string, token: string) =>
    request<PostIt[]>('GET', `/couples/${coupleId}/post-its`, undefined, token),
};

// ---------------------------------------------------------------------------
// Pearls
// ---------------------------------------------------------------------------

export const pearlApi = {
  getInventory: (coupleId: string, token: string) =>
    request<PearlInventory>('GET', `/couples/${coupleId}/pearls`, undefined, token),
};
