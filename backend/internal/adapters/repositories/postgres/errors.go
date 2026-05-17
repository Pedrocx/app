package postgres

import (
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/kuromi-cat/backend/internal/domain"
)

// Códigos de error de PostgreSQL que nos interesan.
const (
	pgErrUniqueViolation     = "23505"
	pgErrForeignKeyViolation = "23503"
	pgErrCheckViolation      = "23514"
	pgErrNotNullViolation    = "23502"
)

// mapPgError convierte errores crudos de pgx en errores de dominio,
// preservando el error original como cause para trazabilidad.
func mapPgError(err error) error {
	if err == nil {
		return nil
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case pgErrUniqueViolation:
			return fmt.Errorf("%w: constraint %s", domain.ErrConflict, pgErr.ConstraintName)
		case pgErrForeignKeyViolation:
			return fmt.Errorf("%w: fk %s", domain.ErrNotFound, pgErr.ConstraintName)
		case pgErrCheckViolation:
			return fmt.Errorf("%w: check %s", domain.ErrInvalidStatAmount, pgErr.ConstraintName)
		}
	}
	return fmt.Errorf("db error: %w", err)
}
