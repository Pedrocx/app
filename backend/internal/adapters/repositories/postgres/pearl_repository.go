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

type pearlRepository struct {
	pool *pgxpool.Pool
}

func NewPearlRepository(pool *pgxpool.Pool) ports.PearlRepository {
	return &pearlRepository{pool: pool}
}

func (r *pearlRepository) FindByCoupleID(ctx context.Context, coupleID uuid.UUID) (*domain.PearlInventory, error) {
	const q = `
		SELECT id, couple_id, total_pearls, user_a_earned, user_b_earned, updated_at
		FROM pearl_inventory WHERE couple_id = $1`

	inv := &domain.PearlInventory{}
	err := r.pool.QueryRow(ctx, q, coupleID).Scan(
		&inv.ID, &inv.CoupleID, &inv.TotalPearls,
		&inv.UserAEarned, &inv.UserBEarned, &inv.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("scan pearl inventory: %w", err)
	}
	return inv, nil
}

// Credit añade perlas al inventario y registra la transacción atómicamente.
// Determina si el user es A o B consultando couples en la misma TX.
func (r *pearlRepository) Credit(ctx context.Context, txn *domain.PearlTransaction) (*domain.PearlInventory, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	txn.ID = uuid.New()
	const insertTx = `
		INSERT INTO pearl_transactions (id, couple_id, user_id, amount, reason, created_at)
		VALUES ($1, $2, $3, $4, $5, NOW())`
	if _, err = tx.Exec(ctx, insertTx,
		txn.ID, txn.CoupleID, txn.UserID, txn.Amount, txn.Reason,
	); err != nil {
		return nil, mapPgError(err)
	}

	// Incrementa el total y el desglose correcto (A o B) en una sola query.
	const updateQ = `
		UPDATE pearl_inventory pi
		SET total_pearls = pi.total_pearls + $1,
		    user_a_earned = pi.user_a_earned + CASE
		        WHEN (SELECT user_a_id FROM couples WHERE id = $2) = $3
		        THEN $1 ELSE 0 END,
		    user_b_earned = pi.user_b_earned + CASE
		        WHEN (SELECT user_b_id FROM couples WHERE id = $2) = $3
		        THEN $1 ELSE 0 END
		WHERE pi.couple_id = $2
		RETURNING pi.id, pi.couple_id, pi.total_pearls, pi.user_a_earned, pi.user_b_earned, pi.updated_at`

	inv := &domain.PearlInventory{}
	err = tx.QueryRow(ctx, updateQ, txn.Amount, txn.CoupleID, txn.UserID).Scan(
		&inv.ID, &inv.CoupleID, &inv.TotalPearls,
		&inv.UserAEarned, &inv.UserBEarned, &inv.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("update pearl inventory (credit): %w", err)
	}

	return inv, tx.Commit(ctx)
}

// Debit descuenta perlas; falla si el saldo total quedaría negativo.
func (r *pearlRepository) Debit(ctx context.Context, txn *domain.PearlTransaction) (*domain.PearlInventory, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx) //nolint:errcheck

	// Verificar saldo suficiente con bloqueo pesimista.
	var currentTotal int
	if err = tx.QueryRow(ctx,
		`SELECT total_pearls FROM pearl_inventory WHERE couple_id = $1 FOR UPDATE`,
		txn.CoupleID,
	).Scan(&currentTotal); err != nil {
		return nil, fmt.Errorf("lock pearl inventory: %w", err)
	}
	if currentTotal < txn.Amount {
		return nil, domain.ErrInsufficientPearls
	}

	txn.ID = uuid.New()
	// Guardar como negativo para el registro de auditoría.
	const insertTx = `
		INSERT INTO pearl_transactions (id, couple_id, user_id, amount, reason, created_at)
		VALUES ($1, $2, $3, $4, $5, NOW())`
	if _, err = tx.Exec(ctx, insertTx,
		txn.ID, txn.CoupleID, txn.UserID, -txn.Amount, txn.Reason,
	); err != nil {
		return nil, mapPgError(err)
	}

	const updateQ = `
		UPDATE pearl_inventory
		SET total_pearls = total_pearls - $1
		WHERE couple_id = $2
		RETURNING id, couple_id, total_pearls, user_a_earned, user_b_earned, updated_at`

	inv := &domain.PearlInventory{}
	err = tx.QueryRow(ctx, updateQ, txn.Amount, txn.CoupleID).Scan(
		&inv.ID, &inv.CoupleID, &inv.TotalPearls,
		&inv.UserAEarned, &inv.UserBEarned, &inv.UpdatedAt,
	)
	if err != nil {
		return nil, fmt.Errorf("update pearl inventory (debit): %w", err)
	}

	return inv, tx.Commit(ctx)
}

func (r *pearlRepository) ListTransactions(
	ctx context.Context, coupleID uuid.UUID, limit int,
) ([]*domain.PearlTransaction, error) {
	const q = `
		SELECT id, couple_id, user_id, amount, reason, created_at
		FROM pearl_transactions
		WHERE couple_id = $1
		ORDER BY created_at DESC
		LIMIT $2`

	rows, err := r.pool.Query(ctx, q, coupleID, limit)
	if err != nil {
		return nil, fmt.Errorf("list pearl transactions: %w", err)
	}
	defer rows.Close()

	var items []*domain.PearlTransaction
	for rows.Next() {
		t := &domain.PearlTransaction{}
		if err := rows.Scan(&t.ID, &t.CoupleID, &t.UserID, &t.Amount, &t.Reason, &t.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan transaction: %w", err)
		}
		items = append(items, t)
	}
	return items, rows.Err()
}
