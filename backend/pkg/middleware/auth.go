package middleware

import (
	"context"
	"net/http"
	"strings"

	"github.com/kuromi-cat/backend/internal/ports"
)

// contextKey es un tipo privado para evitar colisiones de claves en el context.
type contextKey string

const contextKeyUserID contextKey = "user_id"

// Auth retorna un middleware que valida el Bearer token y escribe el userID
// en el contexto de la petición. Rechaza con 401 si el token falta o es inválido.
func Auth(tokenSvc ports.TokenService) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			tokenStr := extractBearerToken(r)
			if tokenStr == "" {
				http.Error(w, `{"error":"missing authorization token"}`, http.StatusUnauthorized)
				return
			}

			userID, err := tokenSvc.Validate(tokenStr)
			if err != nil {
				http.Error(w, `{"error":"invalid or expired token"}`, http.StatusUnauthorized)
				return
			}

			ctx := context.WithValue(r.Context(), contextKeyUserID, userID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// UserIDFromContext extrae el userID autenticado del contexto.
// Devuelve "" si el middleware no corrió (ruta pública) o si el token era inválido.
func UserIDFromContext(ctx context.Context) string {
	v, _ := ctx.Value(contextKeyUserID).(string)
	return v
}

// extractBearerToken obtiene el token del header Authorization o del query param "token"
// (necesario para el handshake de WebSocket que no puede añadir headers customizados).
func extractBearerToken(r *http.Request) string {
	if header := r.Header.Get("Authorization"); header != "" {
		parts := strings.SplitN(header, " ", 2)
		if len(parts) == 2 && strings.EqualFold(parts[0], "bearer") {
			return parts[1]
		}
	}
	// Fallback para WebSocket: el cliente móvil pasa ?token=<jwt>
	if t := r.URL.Query().Get("token"); t != "" {
		return t
	}
	return ""
}
