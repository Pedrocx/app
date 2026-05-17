package websocket

import (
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

// MessageHandler procesa mensajes entrantes ya validados.
// Los casos de uso reales se inyectan desde ws_handler.go.
type MessageHandler func(client *Client, msg domain.WSMessage)

// Client representa una conexión WebSocket activa de un usuario.
// Toda escritura a la red ocurre SOLO en WritePump para serializar el acceso.
type Client struct {
	hub      *Hub
	conn     *websocket.Conn
	send     chan []byte // buffer de salida; Hub escribe aquí, WritePump lee
	UserID   string
	CoupleID string
}

func NewClient(hub *Hub, conn *websocket.Conn, userID, coupleID string) *Client {
	return &Client{
		hub:      hub,
		conn:     conn,
		send:     make(chan []byte, 256),
		UserID:   userID,
		CoupleID: coupleID,
	}
}

// ReadPump bombea mensajes del WebSocket hacia el hub/handlers.
// Corre en su propio goroutine; cuando termina dispara la baja del cliente.
func (c *Client) ReadPump(handler MessageHandler) {
	defer func() {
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

		// Sobrescribir los campos de identidad para evitar suplantación.
		msg.UserID = c.UserID
		msg.CoupleID = c.CoupleID
		msg.Timestamp = time.Now()

		handler(c, msg)
	}
}

// WritePump bombea mensajes del canal send hacia el WebSocket.
// Es el ÚNICO goroutine que escribe en la conexión (gorilla/websocket no es thread-safe).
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

			// Vaciar mensajes acumulados en el buffer para reducir round-trips.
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
