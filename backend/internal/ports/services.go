package ports

// TokenService es la abstracción del mecanismo de autenticación.
// La implementación concreta (JWT) vive en internal/infrastructure/auth.
// Definirlo aquí mantiene los casos de uso independientes del algoritmo.
type TokenService interface {
	// Generate crea un token firmado para el userID dado.
	Generate(userID string) (string, error)

	// Validate verifica la firma y la expiración; devuelve el userID embebido.
	Validate(tokenStr string) (userID string, err error)
}
