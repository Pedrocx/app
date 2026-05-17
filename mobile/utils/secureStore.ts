import * as SecureStore from 'expo-secure-store';

// Claves con prefijo versionado para facilitar migraciones futuras.
const K = {
  TOKEN:       'rkc_v1_token',
  USER_ID:     'rkc_v1_user_id',
  COUPLE_ID:   'rkc_v1_couple_id',
  INVITE_CODE: 'rkc_v1_invite_code',
} as const;

const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: 'com.kuromicatrebelbase',
};

export const secureStorage = {

  // ── Escritura ───────────────────────────────────────────────────────────

  async saveSession(
    token: string,
    userId: string,
    coupleId: string,
    inviteCode?: string,
  ): Promise<void> {
    const writes: Promise<void>[] = [
      SecureStore.setItemAsync(K.TOKEN,     token,    STORE_OPTIONS),
      SecureStore.setItemAsync(K.USER_ID,   userId,   STORE_OPTIONS),
      SecureStore.setItemAsync(K.COUPLE_ID, coupleId, STORE_OPTIONS),
    ];
    if (inviteCode !== undefined) {
      writes.push(SecureStore.setItemAsync(K.INVITE_CODE, inviteCode, STORE_OPTIONS));
    }
    await Promise.all(writes);
  },

  async clearInviteCode(): Promise<void> {
    await SecureStore.deleteItemAsync(K.INVITE_CODE, STORE_OPTIONS);
  },

  // ── Lectura ─────────────────────────────────────────────────────────────

  async getUserId(): Promise<string | null> {
    return SecureStore.getItemAsync(K.USER_ID, STORE_OPTIONS);
  },

  // ── Carga inicial paralela ───────────────────────────────────────────────

  async loadAll(): Promise<{
    token: string | null;
    userId: string | null;
    coupleId: string | null;
    inviteCode: string | null;
  }> {
    const [token, userId, coupleId, inviteCode] = await Promise.all([
      SecureStore.getItemAsync(K.TOKEN,       STORE_OPTIONS),
      SecureStore.getItemAsync(K.USER_ID,     STORE_OPTIONS),
      SecureStore.getItemAsync(K.COUPLE_ID,   STORE_OPTIONS),
      SecureStore.getItemAsync(K.INVITE_CODE, STORE_OPTIONS),
    ]);
    return { token, userId, coupleId, inviteCode };
  },

  // ── Limpieza total ───────────────────────────────────────────────────────

  async clearSession(): Promise<void> {
    await Promise.all([
      SecureStore.deleteItemAsync(K.TOKEN,       STORE_OPTIONS),
      SecureStore.deleteItemAsync(K.USER_ID,     STORE_OPTIONS),
      SecureStore.deleteItemAsync(K.COUPLE_ID,   STORE_OPTIONS),
      SecureStore.deleteItemAsync(K.INVITE_CODE, STORE_OPTIONS),
    ]);
  },

} as const;
