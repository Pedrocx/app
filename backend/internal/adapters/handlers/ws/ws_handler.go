package ws

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/mux"
	"github.com/gorilla/websocket"
	"github.com/kuromi-cat/backend/internal/domain"
	wsInfra "github.com/kuromi-cat/backend/internal/infrastructure/websocket"
	"github.com/kuromi-cat/backend/internal/ports"
	"github.com/kuromi-cat/backend/pkg/middleware"
)

const wsHandlerTimeout = 5 * time.Second

var upgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	// En producción: validar Origin contra el bundle ID de la app.
	CheckOrigin: func(r *http.Request) bool { return true },
}

// Handler gestiona el upgrade HTTP→WebSocket y enruta los eventos entrantes
// a los repositorios correspondientes.
type Handler struct {
	hub        *wsInfra.Hub
	petRepo    ports.PetStateRepository
	postitRepo ports.PostItRepository
	pearlRepo  ports.PearlRepository
	coupleRepo ports.CoupleRepository
}

func NewHandler(
	hub *wsInfra.Hub,
	petRepo ports.PetStateRepository,
	postitRepo ports.PostItRepository,
	pearlRepo ports.PearlRepository,
	coupleRepo ports.CoupleRepository,
) *Handler {
	return &Handler{
		hub:        hub,
		petRepo:    petRepo,
		postitRepo: postitRepo,
		pearlRepo:  pearlRepo,
		coupleRepo: coupleRepo,
	}
}

// ServeWS — GET /ws/{coupleID}
// El token JWT viene en el query param ?token=<jwt> (WebSocket no admite headers custom).
// El middleware Auth ya validó el token y escribió el userID en el contexto.
func (h *Handler) ServeWS(w http.ResponseWriter, r *http.Request) {
	coupleID := mux.Vars(r)["coupleID"]
	userID := middleware.UserIDFromContext(r.Context())
	if userID == "" {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}

	// Verificar que el usuario pertenece a la pareja antes de hacer el upgrade.
	couple, err := h.coupleRepo.FindByID(r.Context(), uuid.MustParse(coupleID))
	if err != nil || !couple.HasMember(uuid.MustParse(userID)) {
		http.Error(w, "forbidden", http.StatusForbidden)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Error("ws: upgrade failed", "error", err)
		return
	}

	client := wsInfra.NewClient(h.hub, conn, userID, coupleID)
	h.hub.RegisterClient(client)

	go client.WritePump()
	go client.ReadPump(h.routeMessage)
}

// routeMessage es el MessageHandler inyectado en ReadPump.
// Cada case crea un context con timeout derivado del context del cliente.
func (h *Handler) routeMessage(c *wsInfra.Client, msg domain.WSMessage) {
	switch msg.Event {

	case domain.EventPetFed:
		var p domain.FeedPetPayload
		if err := remarshal(msg.Payload, &p); err != nil || p.Amount <= 0 || p.Amount > 100 {
			sendError(c, "invalid feed payload")
			return
		}
		h.handleFeedPet(c, p)

	case domain.EventPetPetted:
		var p domain.PetPetPayload
		if err := remarshal(msg.Payload, &p); err != nil || p.Amount <= 0 || p.Amount > 100 {
			sendError(c, "invalid pet payload")
			return
		}
		h.handlePetPet(c, p)

	case domain.EventPostItCreated:
		var p domain.CreatePostItPayload
		if err := remarshal(msg.Payload, &p); err != nil {
			sendError(c, "invalid post-it payload")
			return
		}
		h.handleCreatePostIt(c, p)

	case domain.EventPostItMoved:
		var p domain.MovePostItPayload
		if err := remarshal(msg.Payload, &p); err != nil {
			sendError(c, "invalid move payload")
			return
		}
		h.handleMovePostIt(c, p)

	case domain.EventPostItUpdated:
		var p domain.UpdatePostItPayload
		if err := remarshal(msg.Payload, &p); err != nil {
			sendError(c, "invalid update payload")
			return
		}
		h.handleUpdatePostIt(c, p)

	case domain.EventPostItDeleted:
		var p domain.DeletePostItPayload
		if err := remarshal(msg.Payload, &p); err != nil {
			sendError(c, "invalid delete payload")
			return
		}
		h.handleDeletePostIt(c, p)

	default:
		slog.Warn("ws: unknown event", "event", msg.Event, "user_id", c.UserID)
	}
}

// ---------------------------------------------------------------------------
// Event handlers — cada uno deriva un context con timeout del client context
// ---------------------------------------------------------------------------

func (h *Handler) handleFeedPet(c *wsInfra.Client, p domain.FeedPetPayload) {
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	pet, err := h.petRepo.FindByCoupleID(ctx, uuid.MustParse(c.CoupleID))
	if err != nil {
		sendError(c, "pet not found")
		return
	}
	pet.Feed(p.Amount)
	if err := h.petRepo.Update(ctx, pet); err != nil {
		sendError(c, "failed to save pet state")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:     domain.EventPetFed,
		CoupleID:  c.CoupleID,
		UserID:    c.UserID,
		Payload:   pet,
		Timestamp: time.Now(),
	})
}

func (h *Handler) handlePetPet(c *wsInfra.Client, p domain.PetPetPayload) {
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	pet, err := h.petRepo.FindByCoupleID(ctx, uuid.MustParse(c.CoupleID))
	if err != nil {
		sendError(c, "pet not found")
		return
	}
	pet.Pet(p.Amount)
	if err := h.petRepo.Update(ctx, pet); err != nil {
		sendError(c, "failed to save pet state")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:     domain.EventPetPetted,
		CoupleID:  c.CoupleID,
		UserID:    c.UserID,
		Payload:   pet,
		Timestamp: time.Now(),
	})
}

func (h *Handler) handleCreatePostIt(c *wsInfra.Client, p domain.CreatePostItPayload) {
	if p.PosX < 0 || p.PosX > 100 || p.PosY < 0 || p.PosY > 100 {
		sendError(c, domain.ErrInvalidPosition.Error())
		return
	}
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	postIt := &domain.PostIt{
		ID:       uuid.New(),
		CoupleID: uuid.MustParse(c.CoupleID),
		AuthorID: uuid.MustParse(c.UserID),
		Content:  p.Content,
		PosX:     p.PosX,
		PosY:     p.PosY,
		Color:    p.Color,
		ZIndex:   int(time.Now().UnixMilli()),
	}
	if err := h.postitRepo.Create(ctx, postIt); err != nil {
		sendError(c, "failed to create post-it")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:     domain.EventPostItCreated,
		CoupleID:  c.CoupleID,
		UserID:    c.UserID,
		Payload:   postIt,
		Timestamp: time.Now(),
	})
}

func (h *Handler) handleMovePostIt(c *wsInfra.Client, p domain.MovePostItPayload) {
	if p.PosX < 0 || p.PosX > 100 || p.PosY < 0 || p.PosY > 100 {
		sendError(c, domain.ErrInvalidPosition.Error())
		return
	}
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	postIt, err := h.postitRepo.FindByID(ctx, uuid.MustParse(p.PostItID))
	if err != nil {
		sendError(c, "post-it not found")
		return
	}
	postIt.PosX = p.PosX
	postIt.PosY = p.PosY
	if err := h.postitRepo.Update(ctx, postIt); err != nil {
		sendError(c, "failed to move post-it")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:    domain.EventPostItMoved,
		CoupleID: c.CoupleID,
		UserID:   c.UserID,
		Payload: map[string]any{
			"post_it_id": p.PostItID,
			"pos_x":      p.PosX,
			"pos_y":      p.PosY,
		},
		Timestamp: time.Now(),
	})
}

func (h *Handler) handleUpdatePostIt(c *wsInfra.Client, p domain.UpdatePostItPayload) {
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	postIt, err := h.postitRepo.FindByID(ctx, uuid.MustParse(p.PostItID))
	if err != nil {
		sendError(c, "post-it not found")
		return
	}
	if p.Content != nil {
		postIt.Content = *p.Content
	}
	if p.Color != nil {
		postIt.Color = *p.Color
	}
	if p.IsPinned != nil {
		postIt.IsPinned = *p.IsPinned
	}
	if err := h.postitRepo.Update(ctx, postIt); err != nil {
		sendError(c, "failed to update post-it")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:     domain.EventPostItUpdated,
		CoupleID:  c.CoupleID,
		UserID:    c.UserID,
		Payload:   postIt,
		Timestamp: time.Now(),
	})
}

func (h *Handler) handleDeletePostIt(c *wsInfra.Client, p domain.DeletePostItPayload) {
	ctx, cancel := context.WithTimeout(c.Context(), wsHandlerTimeout)
	defer cancel()

	if err := h.postitRepo.Delete(ctx, uuid.MustParse(p.PostItID)); err != nil {
		sendError(c, "failed to delete post-it")
		return
	}
	_ = h.hub.Broadcast(c.CoupleID, c.UserID, domain.WSMessage{
		Event:     domain.EventPostItDeleted,
		CoupleID:  c.CoupleID,
		UserID:    c.UserID,
		Payload:   map[string]string{"id": p.PostItID},
		Timestamp: time.Now(),
	})
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

func remarshal(src any, dst any) error {
	b, err := json.Marshal(src)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, dst)
}

func sendError(c *wsInfra.Client, msg string) {
	payload, _ := json.Marshal(domain.WSMessage{
		Event:     domain.EventError,
		UserID:    c.UserID,
		CoupleID:  c.CoupleID,
		Payload:   map[string]string{"error": msg},
		Timestamp: time.Now(),
	})
	select {
	case c.SendChan() <- payload:
	default: // cliente lento, drop
	}
}
