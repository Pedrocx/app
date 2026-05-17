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

type petStateRepository struct {
	pool *pgxpool.Pool
}

func NewPetStateRepository(pool *pgxpool.Pool) ports.PetStateRepository {
	return &petStateRepository{pool: pool}
}

func (r *petStateRepository) FindByCoupleID(ctx context.Context, coupleID uuid.UUID) (*domain.PetState, error) {
	const q = `
		SELECT id, couple_id, name, hunger_level, affection_level,
		       last_fed_at, last_petted_at, mood, experience_points, level,
		       created_at, updated_at
		FROM pet_states
		WHERE couple_id = $1`

	row := r.pool.QueryRow(ctx, q, coupleID)
	p := &domain.PetState{}
	var mood string

	err := row.Scan(
		&p.ID, &p.CoupleID, &p.Name, &p.HungerLevel, &p.AffectionLevel,
		&p.LastFedAt, &p.LastPettedAt, &mood,
		&p.ExperiencePoints, &p.Level,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("scan pet state: %w", err)
	}
	p.Mood = domain.PetMood(mood)
	return p, nil
}

// Update persiste los campos de stats mutables. No actualiza couple_id ni timestamps
// de creación para evitar sobreescrituras accidentales.
func (r *petStateRepository) Update(ctx context.Context, state *domain.PetState) error {
	const q = `
		UPDATE pet_states
		SET name              = $2,
		    hunger_level      = $3,
		    affection_level   = $4,
		    last_fed_at       = $5,
		    last_petted_at    = $6,
		    mood              = $7,
		    experience_points = $8,
		    level             = $9
		WHERE id = $1`

	result, err := r.pool.Exec(ctx, q,
		state.ID,
		state.Name, state.HungerLevel, state.AffectionLevel,
		state.LastFedAt, state.LastPettedAt, string(state.Mood),
		state.ExperiencePoints, state.Level,
	)
	if err != nil {
		return mapPgError(err)
	}
	if result.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}
