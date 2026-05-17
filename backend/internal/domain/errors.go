package domain

import "errors"

var (
	ErrNotFound          = errors.New("resource not found")
	ErrUnauthorized      = errors.New("unauthorized")
	ErrForbidden         = errors.New("forbidden: user does not belong to this couple")
	ErrCoupleIncomplete  = errors.New("couple does not have two members yet")
	ErrInsufficientPearls = errors.New("insufficient pearl balance")
	ErrInvalidPosition   = errors.New("post-it position out of bounds [0.000, 100.000]")
	ErrInvalidStatAmount = errors.New("stat amount must be between 1 and 100")
	ErrAlreadyInCouple   = errors.New("user already belongs to a couple")
	ErrConflict          = errors.New("resource already exists")
)
