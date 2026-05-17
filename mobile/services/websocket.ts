import { useGameStore } from '@/store/useGameStore';
import type { WSEventType } from '@/types';

const MAX_RECONNECT_ATTEMPTS = 6;
const BASE_RECONNECT_DELAY_MS = 1_000;

// Mensaje saliente al servidor. El campo `event` mapea a WSEventType.
interface OutboundMessage<T = unknown> {
  event: WSEventType | string;
  payload: T;
}

class WebSocketService {
  private ws: WebSocket | null = null;
  private wsBaseUrl: string | null = null;
  private coupleId: string | null = null;
  private token: string | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalClose = false;

  connect(wsBaseUrl: string, coupleId: string, token: string) {
    this.wsBaseUrl = wsBaseUrl;
    this.coupleId = coupleId;
    this.token = token;
    this.intentionalClose = false;
    this.openConnection();
  }

  private openConnection() {
    if (!this.wsBaseUrl || !this.coupleId || !this.token) return;

    useGameStore.getState().setConnectionStatus('connecting');

    const url = `${this.wsBaseUrl}/ws/${this.coupleId}?token=${this.token}`;
    this.ws = new WebSocket(url);

    this.ws.onopen = this.onOpen;
    this.ws.onmessage = this.onMessage;
    this.ws.onclose = this.onClose;
    this.ws.onerror = this.onError;
  }

  private onOpen = () => {
    this.reconnectAttempts = 0;
    useGameStore.getState().setConnectionStatus('connected');
  };

  private onMessage = (event: MessageEvent<string>) => {
    useGameStore.getState().handleWSMessage(event.data);
  };

  private onClose = (event: CloseEvent) => {
    useGameStore.getState().setConnectionStatus('disconnected');

    if (this.intentionalClose) return;

    // Reconexión con backoff exponencial con jitter.
    if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
      const base = BASE_RECONNECT_DELAY_MS * 2 ** this.reconnectAttempts;
      const jitter = Math.random() * 500;
      const delay = Math.min(base + jitter, 30_000);
      this.reconnectAttempts++;

      console.warn(
        `[WS] Connection closed (code ${event.code}). Reconnecting in ${Math.round(delay)}ms (attempt ${this.reconnectAttempts})`
      );

      this.reconnectTimer = setTimeout(() => this.openConnection(), delay);
    } else {
      console.error('[WS] Max reconnect attempts reached.');
      useGameStore.getState().setConnectionStatus('error');
    }
  };

  private onError = (event: Event) => {
    console.error('[WS] Error:', event);
    // onClose se dispara inmediatamente después, ahí manejamos la reconexión.
  };

  // Reconexión manual (p.ej. cuando la app vuelve a primer plano).
  reconnect() {
    this.clearReconnectTimer();
    this.reconnectAttempts = 0;
    this.openConnection();
  }

  send<T>(event: WSEventType | string, payload: T): boolean {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      console.warn('[WS] Cannot send: connection not open', event);
      return false;
    }
    const msg: OutboundMessage<T> = { event, payload };
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  disconnect() {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.close(1000, 'user_disconnect');
      this.ws = null;
    }
    useGameStore.getState().setConnectionStatus('disconnected');
  }

  get readyState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

// Singleton: una sola conexión activa por proceso.
export const wsService = new WebSocketService();
