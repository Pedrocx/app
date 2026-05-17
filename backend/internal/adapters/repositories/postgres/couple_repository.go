package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/kuromi-cat/backend/internal/domain"
	"github.com/kuromi-cat/backend/internal/ports"
)

type coupleRepository struct {
	pool *pgxpool.Pool
}

func NewCoupleRepository(pool *pgxpool.Pool) ports.CoupleRepository {
	return &coupleRepository{pool: pool}
}

// Create inserta la pareja y llama a create_couple_environment en la misma
// transacción, garantizando que pet_state y pearl_inventory existen al salir.
func (r *coupleRepository) Create(ctx context.Context, couple *domain.Couple) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck — rollback intencional en caso de error

	const insertQ = `
		INSERT INTO couples (id, name, invite_code, user_a_id, user_b_id, is_active, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`

	if _, err = tx.Exec(ctx, insertQ,
		couple.ID, couple.Name, couple.InviteCode,
		couple.UserAID, couple.UserBID, couple.IsActive,
	); err != nil {
		return mapPgError(err)
	}

	// Seed estado de mascota e inventario de perlas en la misma transacción.
	if _, err = tx.Exec(ctx, `SELECT create_couple_environment($1)`, couple.ID); err != nil {
		return fmt.Errorf("create couple environment: %w", err)
	}

	return tx.Commit(ctx)
}

func (r *coupleRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.Couple, error) {
	const q = `
		SELECT id, name, invite_code, user_a_id, user_b_id, is_active, created_at, updated_at
		FROM couples WHERE id = $1`

	return scanCouple(r.pool.QueryRow(ctx, q, id))
}

func (r *coupleRepository) FindByInviteCode(ctx context.Context, code string) (*domain.Couple, error) {
	const q = `
		SELECT id, name, invite_code, user_a_id, user_b_id, is_active, created_at, updated_at
		FROM couples WHERE invite_code = $1`

	return scanCouple(r.pool.QueryRow(ctx, q, code))
}

// FindByUserID busca la pareja activa a la que pertenece el usuario
// (ya sea como user_a o user_b).
func (r *coupleRepository) FindByUserID(ctx context.Context, userID uuid.UUID) (*domain.Couple, error) {
	const q = `
		SELECT id, name, invite_code, user_a_id, user_b_id, is_active, created_at, updated_at
		FROM couples
		WHERE (user_a_id = $1 OR user_b_id = $1)
		  AND is_active = TRUE
		LIMIT 1`

	return scanCouple(r.pool.QueryRow(ctx, q, userID))
}

// Update persiste los campos mutables de la pareja (name, user_b_id, is_active).
func (r *coupleRepository) Update(ctx context.Context, couple *domain.Couple) error {
	const q = `
		UPDATE couples
		SET name      = $2,
		    user_b_id = $3,
		    is_active  = $4
		WHERE id = $1`

	result, err := r.pool.Exec(ctx, q,
		couple.ID, couple.Name, couple.UserBID, couple.IsActive,
	)
	if err != nil {
		return mapPgError(err)
	}
	if result.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func scanCouple(row pgx.Row) (*domain.Couple, error) {
	c := &domain.Couple{}
	err := row.Scan(
		&c.ID, &c.Name, &c.InviteCode,
		&c.UserAID, &c.UserBID, &c.IsActive,
		&c.CreatedAt, &c.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("scan couple: %w", err)
	}
	return c, nil
}
