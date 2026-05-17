package rest

import (
	"net/http"

	coupleUC "github.com/kuromi-cat/backend/internal/usecases/couple"
)

// CoupleHandler gestiona la creación y unión a parejas.
// Todos sus endpoints requieren el middleware Auth.
type CoupleHandler struct {
	uc *coupleUC.UseCase
}

func NewCoupleHandler(uc *coupleUC.UseCase) *CoupleHandler {
	return &CoupleHandler{uc: uc}
}

// Create godoc
//
//	POST /couples
//	Header: Authorization: Bearer <token>
//	Body:   {"name": "..."} (opcional)
//	201:    {"data": {couple}}
func (h *CoupleHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromRequest(r)
	if !ok {
		WriteError(w, http.StatusUnauthorized, "missing user identity")
		return
	}

	var body struct {
		Name string `json:"name"`
	}
	// Body es opcional; si falla el decode enviamos name vacío.
	_ = decodeJSON(w, r, &body)

	couple, err := h.uc.Create(r.Context(), coupleUC.CreateRequest{
		UserID: userID,
		Name:   body.Name,
	})
	if err != nil {
		DomainErrorToHTTP(w, err)
		return
	}

	WriteJSON(w, http.StatusCreated, couple)
}

// Join godoc
//
//	POST /couples/join
//	Header: Authorization: Bearer <token>
//	Body:   {"invite_code": "..."}
//	200:    {"data": {couple}}
func (h *CoupleHandler) Join(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromRequest(r)
	if !ok {
		WriteError(w, http.StatusUnauthorized, "missing user identity")
		return
	}

	var body struct {
		InviteCode string `json:"invite_code"`
	}
	if !decodeJSON(w, r, &body) {
		return
	}
	if body.InviteCode == "" {
		WriteError(w, http.StatusBadRequest, "invite_code is required")
		return
	}

	couple, err := h.uc.Join(r.Context(), coupleUC.JoinRequest{
		UserID:     userID,
		InviteCode: body.InviteCode,
	})
	if err != nil {
		DomainErrorToHTTP(w, err)
		return
	}

	WriteJSON(w, http.StatusOK, couple)
}

// GetMine godoc
//
//	GET /couples/me
//	Header: Authorization: Bearer <token>
//	200:    {"data": {couple}}
func (h *CoupleHandler) GetMine(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFromRequest(r)
	if !ok {
		WriteError(w, http.StatusUnauthorized, "missing user identity")
		return
	}

	couple, err := h.uc.GetMine(r.Context(), userID)
	if err != nil {
		DomainErrorToHTTP(w, err)
		return
	}

	WriteJSON(w, http.StatusOK, couple)
}
