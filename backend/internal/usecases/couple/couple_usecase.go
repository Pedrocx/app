package couple

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/kuromi-cat/backend/internal/domain"
	"github.com/kuromi-cat/backend/internal/ports"
)

// ---------------------------------------------------------------------------
// Request / Response DTOs
// ---------------------------------------------------------------------------

type CreateRequest struct {
	UserID uuid.UUID
	Name   string
}

type JoinRequest struct {
	UserID     uuid.UUID
	InviteCode string
}

// ---------------------------------------------------------------------------
// UseCase
// ---------------------------------------------------------------------------

type UseCase struct {
	coupleRepo ports.CoupleRepository
}

func NewUseCase(coupleRepo ports.CoupleRepository) *UseCase {
	return &UseCase{coupleRepo: coupleRepo}
}

// Create genera una pareja nueva con el usuario como User A.
// Llama a coupleRepo.Create que, en transacción, corre create_couple_environment.
func (uc *UseCase) Create(ctx context.Context, req CreateRequest) (*domain.Couple, error) {
	// Verificar que el usuario no tenga ya una pareja activa.
	existing, err := uc.coupleRepo.FindByUserID(ctx, req.UserID)
	if err != nil && !errors.Is(err, domain.ErrNotFound) {
		return nil, fmt.Errorf("check existing couple: %w", err)
	}
	if existing != nil && existing.IsActive {
		return nil, domain.ErrAlreadyInCouple
	}

	inviteCode, err := generateInviteCode()
	if err != nil {
		return nil, fmt.Errorf("generate invite code: %w", err)
	}

	var name *string
	if trimmed := strings.TrimSpace(req.Name); trimmed != "" {
		name = &trimmed
	}

	couple := &domain.Couple{
		ID:         uuid.New(),
		Name:       name,
		InviteCode: inviteCode,
		UserAID:    req.UserID,
		IsActive:   true,
	}

	if err := uc.coupleRepo.Create(ctx, couple); err != nil {
		return nil, err
	}
	return couple, nil
}

// Join une al usuario a la pareja identificada por inviteCode como User B.
func (uc *UseCase) Join(ctx context.Context, req JoinRequest) (*domain.Couple, error) {
	code := strings.ToLower(strings.TrimSpace(req.InviteCode))
	couple, err := uc.coupleRepo.FindByInviteCode(ctx, code)
	if err != nil {
		if errors.Is(err, domain.ErrNotFound) {
			return nil, domain.ErrNotFound
		}
		return nil, fmt.Errorf("find couple by invite code: %w", err)
	}

	if !couple.IsActive {
		return nil, domain.ErrNotFound
	}
	if couple.HasBothPartners() {
		return nil, fmt.Errorf("%w: couple is already full", domain.ErrConflict)
	}
	if couple.HasMember(req.UserID) {
		return nil, domain.ErrAlreadyInCouple
	}

	couple.UserBID = &req.UserID
	if err := uc.coupleRepo.Update(ctx, couple); err != nil {
		return nil, err
	}
	return couple, nil
}

// GetMine retorna la pareja activa del usuario o ErrNotFound.
func (uc *UseCase) GetMine(ctx context.Context, userID uuid.UUID) (*domain.Couple, error) {
	return uc.coupleRepo.FindByUserID(ctx, userID)
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// generateInviteCode produce un código hex de 12 caracteres criptográficamente seguro.
func generateInviteCode() (string, error) {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
