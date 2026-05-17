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

type postItRepository struct {
	pool *pgxpool.Pool
}

func NewPostItRepository(pool *pgxpool.Pool) ports.PostItRepository {
	return &postItRepository{pool: pool}
}

func (r *postItRepository) Create(ctx context.Context, p *domain.PostIt) error {
	const q = `
		INSERT INTO post_its
		    (id, couple_id, author_id, content, pos_x, pos_y, color, z_index, is_pinned, created_at, updated_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())`

	_, err := r.pool.Exec(ctx, q,
		p.ID, p.CoupleID, p.AuthorID, p.Content,
		p.PosX, p.PosY, p.Color, p.ZIndex, p.IsPinned,
	)
	return mapPgError(err)
}

func (r *postItRepository) FindByID(ctx context.Context, id uuid.UUID) (*domain.PostIt, error) {
	const q = `
		SELECT id, couple_id, author_id, content, pos_x, pos_y, color, z_index, is_pinned, created_at, updated_at
		FROM post_its WHERE id = $1`

	return scanPostIt(r.pool.QueryRow(ctx, q, id))
}

func (r *postItRepository) ListByCoupleID(ctx context.Context, coupleID uuid.UUID) ([]*domain.PostIt, error) {
	const q = `
		SELECT id, couple_id, author_id, content, pos_x, pos_y, color, z_index, is_pinned, created_at, updated_at
		FROM post_its
		WHERE couple_id = $1
		ORDER BY z_index DESC`

	rows, err := r.pool.Query(ctx, q, coupleID)
	if err != nil {
		return nil, fmt.Errorf("list post-its: %w", err)
	}
	defer rows.Close()

	var items []*domain.PostIt
	for rows.Next() {
		p, err := scanPostIt(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, p)
	}
	return items, rows.Err()
}

func (r *postItRepository) Update(ctx context.Context, p *domain.PostIt) error {
	const q = `
		UPDATE post_its
		SET content   = $2,
		    pos_x     = $3,
		    pos_y     = $4,
		    color     = $5,
		    z_index   = $6,
		    is_pinned = $7
		WHERE id = $1`

	result, err := r.pool.Exec(ctx, q,
		p.ID, p.Content, p.PosX, p.PosY, p.Color, p.ZIndex, p.IsPinned,
	)
	if err != nil {
		return mapPgError(err)
	}
	if result.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func (r *postItRepository) Delete(ctx context.Context, id uuid.UUID) error {
	const q = `DELETE FROM post_its WHERE id = $1`
	result, err := r.pool.Exec(ctx, q, id)
	if err != nil {
		return mapPgError(err)
	}
	if result.RowsAffected() == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func scanPostIt(row pgx.Row) (*domain.PostIt, error) {
	p := &domain.PostIt{}
	err := row.Scan(
		&p.ID, &p.CoupleID, &p.AuthorID, &p.Content,
		&p.PosX, &p.PosY, &p.Color, &p.ZIndex, &p.IsPinned,
		&p.CreatedAt, &p.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("scan post-it: %w", err)
	}
	return p, nil
}
