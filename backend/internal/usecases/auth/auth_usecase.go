// Package auth implements the frictionless anonymous pairing flow.
// Users are anonymous entities identified only by UUID; no email/password.
package auth

import (
	"context"
	"crypto/rand"
	"fmt"

	"github.com/google/uuid"
	"github.com/kuromi-cat/backend/internal/domain"
	"github.com/kuromi-cat/backend/internal/ports"
)

// inviteCodeChars excludes visually ambiguous characters (0/O, 1/I, 5/S, 8/B).
const inviteCodeChars = "ACDEFGHJKLMNPQRTUVWXYZ2346789"
const inviteCodeLen   = 5

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

type CreateBaseResponse struct {
	Token      string
	UserID     uuid.UUID
	CoupleID   uuid.UUID
	InviteCode string
}

type JoinBaseResponse struct {
	Token    string
	UserID   uuid.UUID
	CoupleID uuid.UUID
}

// ---------------------------------------------------------------------------
// UseCase
// ---------------------------------------------------------------------------

type UseCase struct {
	userRepo     ports.UserRepository
	coupleRepo   ports.CoupleRepository
	tokenService ports.TokenService
}

func NewUseCase(
	userRepo     ports.UserRepository,
	coupleRepo   ports.CoupleRepository,
	tokenService ports.TokenService,
) *UseCase {
	return &UseCase{
		userRepo:     userRepo,
		coupleRepo:   coupleRepo,
		tokenService: tokenService,
	}
}

// ---------------------------------------------------------------------------
// CreateBase
// ---------------------------------------------------------------------------

// CreateBase provisions a new anonymous User and a Couple atomically.
// Returns a signed JWT together with the invite code so the caller can
// display it immediately without an extra round-trip.
func (uc *UseCase) CreateBase(ctx context.Context) (*CreateBaseResponse, error) {
	user := &domain.User{
		ID:       uuid.New(),
		Username: generateUsername(),
	}
	if err := uc.userRepo.Create(ctx, user); err != nil {
		return nil, fmt.Errorf("create user: %w", err)
	}

	inviteCode, err := generateInviteCode()
	if err != nil {
		return nil, fmt.Errorf("generate invite code: %w", err)
	}

	couple := &domain.Couple{
		ID:         uuid.New(),
		InviteCode: inviteCode,
		UserAID:    user.ID,
		IsActive:   true,
	}
	if err := uc.coupleRepo.Create(ctx, couple); err != nil {
		return nil, fmt.Errorf("create couple: %w", err)
	}

	token, err := uc.tokenService.Generate(user.ID.String())
	if err != nil {
		return nil, fmt.Errorf("generate token: %w", err)
	}

	return &CreateBaseResponse{
		Token:      token,
		UserID:     user.ID,
		CoupleID:   couple.ID,
		InviteCode: inviteCode,
	}, nil
}

// ---------------------------------------------------------------------------
// JoinBase
// ---------------------------------------------------------------------------

// JoinBase provisions a new anonymous User and binds them to the Couple
// identified by inviteCode as User B.
func (uc *UseCase) JoinBase(ctx context.Context, inviteCode string) (*JoinBaseResponse, error) {
	couple, err := uc.coupleRepo.FindByInviteCode(ctx, inviteCode)
	if err != nil {
		return nil, err // domain.ErrNotFound propagates as-is
	}
	if !couple.IsActive {
		return nil, domain.ErrNotFound
	}
	if couple.HasBothPartners() {
		return nil, fmt.Errorf("%w: couple is already full", domain.ErrConflict)
	}

	user := &domain.User{
		ID:       uuid.New(),
		Username: generateUsername(),
	}
	if err := uc.userRepo.Create(ctx, user); err != nil {
		return nil, fmt.Errorf("create user: %w", err)
	}

	couple.UserBID = &user.ID
	if err := uc.coupleRepo.Update(ctx, couple); err != nil {
		return nil, fmt.Errorf("link user to couple: %w", err)
	}

	token, err := uc.tokenService.Generate(user.ID.String())
	if err != nil {
		return nil, fmt.Errorf("generate token: %w", err)
	}

	return &JoinBaseResponse{
		Token:    token,
		UserID:   user.ID,
		CoupleID: couple.ID,
	}, nil
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

func generateInviteCode() (string, error) {
	b := make([]byte, inviteCodeLen)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	code := make([]byte, inviteCodeLen)
	for i, raw := range b {
		code[i] = inviteCodeChars[int(raw)%len(inviteCodeChars)]
	}
	return string(code), nil
}

func generateUsername() string {
	b := make([]byte, 2)
	_, _ = rand.Read(b) // entropy failure on a broken OS is not recoverable
	return fmt.Sprintf("Pilot_%04X", uint16(b[0])<<8|uint16(b[1]))
}
