package domain

import "time"

// WSEventType identifica el tipo de mensaje enviado por WebSocket.
// El cliente React Native usa este campo para enrutar al handler correcto en el store.
type WSEventType string

const (
	EventPetFed            WSEventType = "PET_FED"
	EventPetPetted         WSEventType = "PET_PETTED"
	EventPetStateUpdate    WSEventType = "PET_STATE_UPDATE"
	EventPostItCreated     WSEventType = "POST_IT_CREATED"
	EventPostItUpdated     WSEventType = "POST_IT_UPDATED"
	EventPostItDeleted     WSEventType = "POST_IT_DELETED"
	EventPostItMoved       WSEventType = "POST_IT_MOVED"
	EventPearlsUpdated     WSEventType = "PEARLS_UPDATED"
	EventUserConnected     WSEventType = "USER_CONNECTED"
	EventUserDisconnected  WSEventType = "USER_DISCONNECTED"
	EventError             WSEventType = "ERROR"
)

// WSMessage es el sobre genérico de todos los mensajes WebSocket.
// Payload se serializa/deserializa según el Event correspondiente.
type WSMessage struct {
	Event     WSEventType `json:"event"`
	CoupleID  string      `json:"couple_id"`
	UserID    string      `json:"user_id"`
	Payload   any         `json:"payload"`
	Timestamp time.Time   `json:"timestamp"`
}

// ---------------------------------------------------------------------------
// Payloads específicos (inbound desde el cliente)
// ---------------------------------------------------------------------------

type FeedPetPayload struct {
	Amount int `json:"amount"`
}

type PetPetPayload struct {
	Amount int `json:"amount"`
}

type CreatePostItPayload struct {
	Content string  `json:"content"`
	PosX    float64 `json:"pos_x"`
	PosY    float64 `json:"pos_y"`
	Color   string  `json:"color"`
}

type MovePostItPayload struct {
	PostItID string  `json:"post_it_id"`
	PosX     float64 `json:"pos_x"`
	PosY     float64 `json:"pos_y"`
}

type UpdatePostItPayload struct {
	PostItID string  `json:"post_it_id"`
	Content  *string `json:"content,omitempty"`
	Color    *string `json:"color,omitempty"`
	IsPinned *bool   `json:"is_pinned,omitempty"`
}

type DeletePostItPayload struct {
	PostItID string `json:"post_it_id"`
}
