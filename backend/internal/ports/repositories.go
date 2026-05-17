// Package ports define las interfaces que separan los casos de uso
// de cualquier implementación concreta de persistencia o infraestructura.
// Los repositorios de PostgreSQL (adapters) implementan estas interfaces.
package ports

import (
	"context"

	"github.com/google/uuid"
	"github.com/kuromi-cat/backend/internal/domain"
)

// ---------------------------------------------------------------------------
// UserRepository
// ---------------------------------------------------------------------------

type UserRepository interface {
	Create(ctx context.Context, user *domain.User) error
	FindByID(ctx context.Context, id uuid.UUID) (*domain.User, error)
	FindByEmail(ctx context.Context, email string) (*domain.User, error)
	FindByUsername(ctx context.Context, username string) (*domain.User, error)
}

// ---------------------------------------------------------------------------
// CoupleRepository
// ---------------------------------------------------------------------------

type CoupleRepository interface {
	Create(ctx context.Context, couple *domain.Couple) error
	FindByID(ctx context.Context, id uuid.UUID) (*domain.Couple, error)
	FindByInviteCode(ctx context.Context, code string) (*domain.Couple, error)
	FindByUserID(ctx context.Context, userID uuid.UUID) (*domain.Couple, error)
	Update(ctx context.Context, couple *domain.Couple) error
}

// ---------------------------------------------------------------------------
// PetStateRepository
// ---------------------------------------------------------------------------

type PetStateRepository interface {
	FindByCoupleID(ctx context.Context, coupleID uuid.UUID) (*domain.PetState, error)
	Update(ctx context.Context, state *domain.PetState) error
}

// ---------------------------------------------------------------------------
// PostItRepository
// ---------------------------------------------------------------------------

type PostItRepository interface {
	Create(ctx context.Context, p *domain.PostIt) error
	FindByID(ctx context.Context, id uuid.UUID) (*domain.PostIt, error)
	ListByCoupleID(ctx context.Context, coupleID uuid.UUID) ([]*domain.PostIt, error)
	Update(ctx context.Context, p *domain.PostIt) error
	Delete(ctx context.Context, id uuid.UUID) error
}

// ---------------------------------------------------------------------------
// PearlRepository
// ---------------------------------------------------------------------------

type PearlRepository interface {
	FindByCoupleID(ctx context.Context, coupleID uuid.UUID) (*domain.PearlInventory, error)
	// Credit adds amount to inventory and records the transaction atomically.
	Credit(ctx context.Context, tx *domain.PearlTransaction) (*domain.PearlInventory, error)
	// Debit subtracts amount and records the transaction atomically.
	Debit(ctx context.Context, tx *domain.PearlTransaction) (*domain.PearlInventory, error)
	ListTransactions(ctx context.Context, coupleID uuid.UUID, limit int) ([]*domain.PearlTransaction, error)
}
