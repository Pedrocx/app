package domain

import (
	"time"

	"github.com/google/uuid"
)

// ---------------------------------------------------------------------------
// User
// ---------------------------------------------------------------------------

type User struct {
	ID           uuid.UUID `json:"id"           db:"id"`
	Username     string    `json:"username"      db:"username"`
	Email        string    `json:"email"         db:"email"`
	PasswordHash string    `json:"-"             db:"password_hash"`
	DisplayName  *string   `json:"display_name"  db:"display_name"`
	AvatarURL    *string   `json:"avatar_url"    db:"avatar_url"`
	CreatedAt    time.Time `json:"created_at"    db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"    db:"updated_at"`
}

// ---------------------------------------------------------------------------
// Couple
// ---------------------------------------------------------------------------

type Couple struct {
	ID         uuid.UUID  `json:"id"          db:"id"`
	Name       *string    `json:"name"         db:"name"`
	InviteCode string     `json:"invite_code"  db:"invite_code"`
	UserAID    uuid.UUID  `json:"user_a_id"    db:"user_a_id"`
	UserBID    *uuid.UUID `json:"user_b_id"    db:"user_b_id"`
	IsActive   bool       `json:"is_active"    db:"is_active"`
	CreatedAt  time.Time  `json:"created_at"   db:"created_at"`
	UpdatedAt  time.Time  `json:"updated_at"   db:"updated_at"`
}

func (c *Couple) HasBothPartners() bool {
	return c.UserBID != nil
}

func (c *Couple) HasMember(userID uuid.UUID) bool {
	if c.UserAID == userID {
		return true
	}
	return c.UserBID != nil && *c.UserBID == userID
}

// ---------------------------------------------------------------------------
// PetState
// ---------------------------------------------------------------------------

type PetMood string

const (
	MoodHappy    PetMood = "happy"
	MoodNeutral  PetMood = "neutral"
	MoodSad      PetMood = "sad"
	MoodHungry   PetMood = "hungry"
	MoodLoved    PetMood = "loved"
	MoodPlayful  PetMood = "playful"
)

const (
	PetLevelUpXPThreshold = 100
	HungerDecayPerHour    = 5
	AffectionDecayPerHour = 3
	MaxStatValue          = 100
	MinStatValue          = 0
)

type PetState struct {
	ID               uuid.UUID  `json:"id"                db:"id"`
	CoupleID         uuid.UUID  `json:"couple_id"         db:"couple_id"`
	Name             string     `json:"name"              db:"name"`
	HungerLevel      int        `json:"hunger_level"      db:"hunger_level"`
	AffectionLevel   int        `json:"affection_level"   db:"affection_level"`
	LastFedAt        *time.Time `json:"last_fed_at"       db:"last_fed_at"`
	LastPettedAt     *time.Time `json:"last_petted_at"    db:"last_petted_at"`
	Mood             PetMood    `json:"mood"              db:"mood"`
	ExperiencePoints int        `json:"experience_points" db:"experience_points"`
	Level            int        `json:"level"             db:"level"`
	CreatedAt        time.Time  `json:"created_at"        db:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"        db:"updated_at"`
}

// ComputeMood derives the current mood from stat levels.
// Called after any stat mutation before persisting.
func (p *PetState) ComputeMood() PetMood {
	switch {
	case p.HungerLevel < 20:
		return MoodHungry
	case p.AffectionLevel >= 80 && p.HungerLevel >= 60:
		return MoodLoved
	case p.HungerLevel >= 70 && p.AffectionLevel >= 70:
		return MoodHappy
	case p.HungerLevel < 40 || p.AffectionLevel < 30:
		return MoodSad
	default:
		return MoodNeutral
	}
}

func clampStat(v, min, max int) int {
	if v < min {
		return min
	}
	if v > max {
		return max
	}
	return v
}

func (p *PetState) Feed(amount int) {
	now := time.Now()
	p.HungerLevel = clampStat(p.HungerLevel+amount, MinStatValue, MaxStatValue)
	p.LastFedAt = &now
	p.Mood = p.ComputeMood()
}

func (p *PetState) Pet(amount int) {
	now := time.Now()
	p.AffectionLevel = clampStat(p.AffectionLevel+amount, MinStatValue, MaxStatValue)
	p.LastPettedAt = &now
	p.Mood = p.ComputeMood()
}

func (p *PetState) AddXP(xp int) {
	p.ExperiencePoints += xp
	for p.ExperiencePoints >= PetLevelUpXPThreshold {
		p.ExperiencePoints -= PetLevelUpXPThreshold
		p.Level++
	}
}

// ---------------------------------------------------------------------------
// PostIt
// ---------------------------------------------------------------------------

type PostIt struct {
	ID        uuid.UUID `json:"id"         db:"id"`
	CoupleID  uuid.UUID `json:"couple_id"  db:"couple_id"`
	AuthorID  uuid.UUID `json:"author_id"  db:"author_id"`
	Content   string    `json:"content"    db:"content"`
	PosX      float64   `json:"pos_x"      db:"pos_x"` // relative % [0.000 – 100.000]
	PosY      float64   `json:"pos_y"      db:"pos_y"` // relative % [0.000 – 100.000]
	Color     string    `json:"color"      db:"color"`
	ZIndex    int       `json:"z_index"    db:"z_index"`
	IsPinned  bool      `json:"is_pinned"  db:"is_pinned"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// ---------------------------------------------------------------------------
// PearlInventory
// ---------------------------------------------------------------------------

type PearlInventory struct {
	ID          uuid.UUID `json:"id"           db:"id"`
	CoupleID    uuid.UUID `json:"couple_id"    db:"couple_id"`
	TotalPearls int       `json:"total_pearls" db:"total_pearls"`
	UserAEarned int       `json:"user_a_earned" db:"user_a_earned"`
	UserBEarned int       `json:"user_b_earned" db:"user_b_earned"`
	UpdatedAt   time.Time `json:"updated_at"   db:"updated_at"`
}

type PearlTransaction struct {
	ID        uuid.UUID `json:"id"         db:"id"`
	CoupleID  uuid.UUID `json:"couple_id"  db:"couple_id"`
	UserID    uuid.UUID `json:"user_id"    db:"user_id"`
	Amount    int       `json:"amount"     db:"amount"`
	Reason    string    `json:"reason"     db:"reason"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}
