package rest

import (
	"errors"
	"net/http"
	"strings"

	"github.com/kuromi-cat/backend/internal/domain"
	authUC "github.com/kuromi-cat/backend/internal/usecases/auth"
)

// AuthHandler exposes the two public frictionless-auth endpoints.
// Neither endpoint requires an Authorization header.
type AuthHandler struct {
	uc *authUC.UseCase
}

func NewAuthHandler(uc *authUC.UseCase) *AuthHandler {
	return &AuthHandler{uc: uc}
}

// CreateBase godoc
//
//	POST /auth/create-base
//	Body: (empty)
//	201:  {"data":{"token":"…","user_id":"…","couple_id":"…","invite_code":"XXXXX"}}
func (h *AuthHandler) CreateBase(w http.ResponseWriter, r *http.Request) {
	result, err := h.uc.CreateBase(r.Context())
	if err != nil {
		WriteError(w, http.StatusInternalServerError, "failed to create base")
		return
	}
	WriteJSON(w, http.StatusCreated, map[string]any{
		"token":       result.Token,
		"user_id":     result.UserID,
		"couple_id":   result.CoupleID,
		"invite_code": result.InviteCode,
	})
}

// JoinBase godoc
//
//	POST /auth/join-base
//	Body: {"invite_code":"XXXXX"}
//	200:  {"data":{"token":"…","user_id":"…","couple_id":"…"}}
func (h *AuthHandler) JoinBase(w http.ResponseWriter, r *http.Request) {
	var body struct {
		InviteCode string `json:"invite_code"`
	}
	if !decodeJSON(w, r, &body) {
		return
	}

	code := strings.ToUpper(strings.TrimSpace(body.InviteCode))
	if code == "" {
		WriteError(w, http.StatusBadRequest, "invite_code is required")
		return
	}

	result, err := h.uc.JoinBase(r.Context(), code)
	if err != nil {
		switch {
		case errors.Is(err, domain.ErrNotFound):
			WriteError(w, http.StatusNotFound, "invite code not found or inactive")
		case errors.Is(err, domain.ErrConflict):
			WriteError(w, http.StatusConflict, "couple is already full")
		default:
			WriteError(w, http.StatusInternalServerError, "failed to join base")
		}
		return
	}

	WriteJSON(w, http.StatusOK, map[string]any{
		"token":     result.Token,
		"user_id":   result.UserID,
		"couple_id": result.CoupleID,
	})
}
