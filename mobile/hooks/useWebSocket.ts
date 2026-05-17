import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { wsService } from '@/services/websocket';
import { useGameStore, selectIsConnected, selectPartnerOnline } from '@/store/useGameStore';
import type { WSEventType } from '@/types';

const WS_BASE_URL = process.env.EXPO_PUBLIC_WS_URL ?? 'ws://10.0.2.2:8080'; // 10.0.2.2 = localhost en emulador Android

interface UseWebSocketOptions {
  coupleId: string;
  token: string;
}

interface UseWebSocketReturn {
  isConnected: boolean;
  partnerOnline: boolean;
  send: <T>(event: WSEventType | string, payload: T) => boolean;
}

/**
 * Hook que gestiona el ciclo de vida completo de la conexión WebSocket:
 * - Conecta al montar, desconecta al desmontar.
 * - Reconecta automáticamente cuando la app vuelve a primer plano.
 * - Expone un método `send` tipado para emitir eventos al servidor.
 */
export function useWebSocket({ coupleId, token }: UseWebSocketOptions): UseWebSocketReturn {
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const isConnected = useGameStore(selectIsConnected);
  const partnerOnline = useGameStore(selectPartnerOnline);

  useEffect(() => {
    wsService.connect(WS_BASE_URL, coupleId, token);

    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasBackground = appStateRef.current.match(/inactive|background/);
      const comingToForeground = nextState === 'active';

      if (wasBackground && comingToForeground) {
        wsService.reconnect();
      }
      appStateRef.current = nextState;
    });

    return () => {
      subscription.remove();
      wsService.disconnect();
    };
  }, [coupleId, token]);

  return {
    isConnected,
    partnerOnline,
    send: wsService.send.bind(wsService),
  };
}
