// Package websocket implementa el Hub de conexiones en tiempo real.
//
// Thread-safety: el mapa `rooms` es EXCLUSIVO del goroutine Run().
// Toda escritura/lectura pasa por channels, eliminando la necesidad de mutex
// en las operaciones calientes del broadcast (patrón CSP de Go).
package websocket

import (
	"encoding/json"
	"log/slog"
	"time"

	"github.com/kuromi-cat/backend/internal/domain"
)

// RoomMessage encapsula un payload de broadcast con su contexto de sala.
type RoomMessage struct {
	CoupleID string
	SenderID string
	Payload  []byte
}

// Hub mantiene el registro de salas (una por pareja) y distribuye
// los mensajes entrantes a todos los clientes de la sala excepto el emisor.
type Hub struct {
	// rooms es el único estado mutable; solo Run() lo toca.
	rooms map[string]map[*Client]bool

	// Channels de control — thread-safe por diseño de Go.
	broadcast  chan RoomMessage
	register   chan *Client
	unregister chan *Client
}

func NewHub() *Hub {
	return &Hub{
		rooms:      make(map[string]map[*Client]bool),
		broadcast:  make(chan RoomMessage, 512),
		register:   make(chan *Client),
		unregister: make(chan *Client),
	}
}

// Run debe ejecutarse en su propio goroutine desde main.
// Es el único propietario del mapa rooms; nunca bloquea en I/O de red.
func (h *Hub) Run() {
	for {
		select {

		case client := <-h.register:
			if h.rooms[client.CoupleID] == nil {
				h.rooms[client.CoupleID] = make(map[*Client]bool)
			}
			h.rooms[client.CoupleID][client] = true

			slog.Info("ws: client registered",
				"user_id", client.UserID,
				"couple_id", client.CoupleID,
				"room_size", len(h.rooms[client.CoupleID]),
			)

			// Notificar al compañero que este usuario se conectó.
			h.broadcastEvent(client.CoupleID, client.UserID, domain.WSMessage{
				Event:     domain.EventUserConnected,
				CoupleID:  client.CoupleID,
				UserID:    client.UserID,
				Payload:   map[string]string{"user_id": client.UserID},
				Timestamp: time.Now(),
			})

		case client := <-h.unregister:
			room, ok := h.rooms[client.CoupleID]
			if !ok {
				continue
			}
			if _, exists := room[client]; !exists {
				continue
			}

			delete(room, client)
			close(client.send)

			if len(room) == 0 {
				delete(h.rooms, client.CoupleID)
			}

			slog.Info("ws: client unregistered",
				"user_id", client.UserID,
				"couple_id", client.CoupleID,
			)

			h.broadcastEvent(client.CoupleID, client.UserID, domain.WSMessage{
				Event:     domain.EventUserDisconnected,
				CoupleID:  client.CoupleID,
				UserID:    client.UserID,
				Payload:   map[string]string{"user_id": client.UserID},
				Timestamp: time.Now(),
			})

		case msg := <-h.broadcast:
			h.deliverToRoom(msg)
		}
	}
}

// deliverToRoom envía el payload a todos los clientes de la sala
// excepto al emisor original. Si el canal de un cliente está lleno
// (cliente lento) se desconecta para no bloquear la sala.
func (h *Hub) deliverToRoom(msg RoomMessage) {
	clients, ok := h.rooms[msg.CoupleID]
	if !ok {
		return
	}

	for c := range clients {
		if c.UserID == msg.SenderID {
			continue
		}
		select {
		case c.send <- msg.Payload:
		default:
			// Canal del cliente lleno → slow client, drop it.
			slog.Warn("ws: dropping slow client", "user_id", c.UserID)
			close(c.send)
			delete(clients, c)
		}
	}
}

// Broadcast serializa msg y lo encola para entrega asíncrona.
// Thread-safe: puede llamarse desde cualquier goroutine (handlers HTTP, timers, etc.)
func (h *Hub) Broadcast(coupleID, senderID string, msg domain.WSMessage) error {
	payload, err := json.Marshal(msg)
	if err != nil {
		return err
	}
	h.broadcast <- RoomMessage{
		CoupleID: coupleID,
		SenderID: senderID,
		Payload:  payload,
	}
	return nil
}

// broadcastEvent es el helper interno que bypasea la serialización para
// eventos de control generados dentro de Run() (ya estamos en el goroutine correcto).
func (h *Hub) broadcastEvent(coupleID, senderID string, msg domain.WSMessage) {
	payload, err := json.Marshal(msg)
	if err != nil {
		slog.Error("ws: failed to marshal control event", "error", err)
		return
	}
	h.deliverToRoom(RoomMessage{
		CoupleID: coupleID,
		SenderID: senderID,
		Payload:  payload,
	})
}

// RegisterClient expone el channel de registro (thread-safe).
func (h *Hub) RegisterClient(c *Client) {
	h.register <- c
}

// UnregisterClient expone el channel de baja (thread-safe).
func (h *Hub) UnregisterClient(c *Client) {
	h.unregister <- c
}
