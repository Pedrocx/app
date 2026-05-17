package rest

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"

	"github.com/google/uuid"
	"github.com/kuromi-cat/backend/internal/domain"
	"github.com/kuromi-cat/backend/pkg/middleware"
)

// envelope es el sobre JSON estándar de todas las respuestas.
//
//	Éxito:  {"data": {...}}
//	Error:  {"error": "mensaje legible"}
type envelope struct {
	Data  any    `json:"data,omitempty"`
	Error string `json:"error,omitempty"`
}

// WriteJSON serializa data en un sobre {"data": ...} con el status code dado.
func WriteJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(envelope{Data: data})
}

// WriteError escribe un sobre {"error": msg} con el status code dado.
func WriteError(w http.ResponseWriter, status int, msg string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(envelope{Error: msg})
}

// DomainErrorToHTTP convierte errores de dominio conocidos a su status HTTP.
func DomainErrorToHTTP(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, domain.ErrNotFound):
		WriteError(w, http.StatusNotFound, "resource not found")
	case errors.Is(err, domain.ErrUnauthorized):
		WriteError(w, http.StatusUnauthorized, "invalid credentials")
	case errors.Is(err, domain.ErrForbidden):
		WriteError(w, http.StatusForbidden, "access denied")
	case errors.Is(err, domain.ErrConflict):
		WriteError(w, http.StatusConflict, "resource already exists")
	case errors.Is(err, domain.ErrAlreadyInCouple):
		WriteError(w, http.StatusConflict, "user already belongs to a couple")
	case errors.Is(err, domain.ErrInsufficientPearls):
		WriteError(w, http.StatusUnprocessableEntity, "insufficient pearl balance")
	case errors.Is(err, domain.ErrInvalidPosition):
		WriteError(w, http.StatusBadRequest, err.Error())
	default:
		WriteError(w, http.StatusInternalServerError, "internal server error")
	}
}

// userIDFromRequest extrae y parsea el userID del contexto (puesto por el middleware Auth).
func userIDFromRequest(r *http.Request) (uuid.UUID, bool) {
	str := middleware.UserIDFromContext(r.Context())
	id, err := uuid.Parse(str)
	if err != nil {
		return uuid.Nil, false
	}
	return id, true
}

// decodeJSON decodifica el body JSON y responde 400 en caso de error.
// Retorna true solo si el decode fue exitoso.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1 MB limit
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(dst); err != nil {
		WriteError(w, http.StatusBadRequest, "invalid request body: "+err.Error())
		return false
	}
	return true
}

// contextWithCancel es un alias para no importar context en los handlers.
func contextWithCancel(parent context.Context) (context.Context, context.CancelFunc) {
	return context.WithCancel(parent)
}
