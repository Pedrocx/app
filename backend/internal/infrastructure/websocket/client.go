package websocket

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/gorilla/websocket"
	"github.com/kuromi-cat/backend/internal/domain"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10 // siempre < pongWait
	maxMessageSize = 256 * 1024           // 256 KB
)

// MessageHandler procesa mensajes entrantes ya autenticados.
type MessageHandler func(client *Client, msg domain.WSMessage)

// Client representa una conexión WebSocket activa de un usuario.
// Toda escritura a la red ocurre SOLO en WritePump para respetar la
// restricción de single-writer de gorilla/websocket.
type Client struct {
	hub      *Hub
	conn     *websocket.Conn
	send     chan []byte // buffer de salida; Hub escribe, WritePump lee
	UserID   string
	CoupleID string

	// ctx se cancela cuando el cliente se desconecta,
	// propagando la cancelación a los handlers de DB en curso.
	ctx    context.Context
	cancel context.CancelFunc
}

func NewClient(hub *Hub, conn *websocket.Conn, userID, coupleID string) *Client {
	ctx, cancel := context.WithCancel(context.Background())
	return &Client{
		hub:      hub,
		conn:     conn,
		send:     make(chan []byte, 256),
		UserID:   userID,
		CoupleID: coupleID,
		ctx:      ctx,
		cancel:   cancel,
	}
}

// Context retorna el contexto del ciclo de vida de esta conexión.
// Los handlers de eventos deben derivar sus contextos con timeout de aquí.
func (c *Client) Context() context.Context {
	return c.ctx
}

// SendChan expone el canal de escritura como send-only para los helpers externos.
func (c *Client) SendChan() chan<- []byte {
	return c.send
}

// ReadPump bombea mensajes entrantes del WebSocket al handler.
// Corre en su propio goroutine; al terminar cancela el contexto y baja al cliente.
func (c *Client) ReadPump(handler MessageHandler) {
	defer func() {
		c.cancel()
		c.hub.UnregisterClient(c)
		c.conn.Close()
	}()

	c.conn.SetReadLimit(maxMessageSize)
	_ = c.conn.SetReadDeadline(time.Now().Add(pongWait))
	c.conn.SetPongHandler(func(string) error {
		return c.conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		_, raw, err := c.conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(
				err,
				websocket.CloseGoingAway,
				websocket.CloseAbnormalClosure,
			) {
				slog.Error("ws: unexpected close", "user_id", c.UserID, "error", err)
			}
			return
		}

		var msg domain.WSMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			slog.Warn("ws: malformed message", "user_id", c.UserID, "error", err)
			continue
		}

		// Sobrescribir identidad para prevenir suplantación.
		msg.UserID = c.UserID
		msg.CoupleID = c.CoupleID
		msg.Timestamp = time.Now()

		handler(c, msg)
	}
}

// WritePump bombea mensajes del canal send al WebSocket.
// Es el ÚNICO goroutine que escribe en la conexión.
func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		c.conn.Close()
	}()

	for {
		select {
		case payload, ok := <-c.send:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				// Hub cerró el canal → conexión terminada limpiamente.
				_ = c.conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			_, _ = w.Write(payload)

			// Vaciar mensajes acumulados para reducir round-trips.
			pending := len(c.send)
			for i := 0; i < pending; i++ {
				_, _ = w.Write([]byte{'\n'})
				_, _ = w.Write(<-c.send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			_ = c.conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
