-- ============================================================
-- La Base Rebelde de Kuromi-Cat — Esquema inicial
-- PostgreSQL 15+ / AWS Aurora v3
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    username        VARCHAR(50) NOT NULL,
    email           VARCHAR(255) NOT NULL,
    password_hash   TEXT        NOT NULL,
    display_name    VARCHAR(100),
    avatar_url      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_users_username UNIQUE (username),
    CONSTRAINT uq_users_email    UNIQUE (email)
);

CREATE INDEX idx_users_email    ON users (email);
CREATE INDEX idx_users_username ON users (username);

-- ============================================================
-- COUPLES  (entorno compartido)
-- Cada pareja es una "sala" que vincula a dos usuarios.
-- invite_code permite que el User B se una escaneando/copiando el código.
-- ============================================================
CREATE TABLE couples (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    name            VARCHAR(100),
    invite_code     VARCHAR(20) NOT NULL,
    user_a_id       UUID        NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    user_b_id       UUID                 REFERENCES users (id) ON DELETE SET NULL,
    is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_couples_invite_code UNIQUE (invite_code),
    CONSTRAINT chk_couples_distinct_users CHECK (user_a_id <> user_b_id)
);

CREATE INDEX idx_couples_user_a      ON couples (user_a_id);
CREATE INDEX idx_couples_user_b      ON couples (user_b_id);
CREATE INDEX idx_couples_invite_code ON couples (invite_code);

-- ============================================================
-- PET STATE  (estado_mascota)
-- Exactamente un registro por pareja (1:1).
-- hunger/affection en [0, 100]; mood es un enum de texto.
-- ============================================================
CREATE TYPE pet_mood AS ENUM ('happy', 'neutral', 'sad', 'hungry', 'loved', 'playful');

CREATE TABLE pet_states (
    id                  UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    couple_id           UUID        NOT NULL REFERENCES couples (id) ON DELETE CASCADE,
    name                VARCHAR(50) NOT NULL DEFAULT 'Kuromi-Cat',
    hunger_level        SMALLINT    NOT NULL DEFAULT 70,
    affection_level     SMALLINT    NOT NULL DEFAULT 50,
    last_fed_at         TIMESTAMPTZ,
    last_petted_at      TIMESTAMPTZ,
    mood                pet_mood    NOT NULL DEFAULT 'neutral',
    experience_points   INTEGER     NOT NULL DEFAULT 0,
    level               SMALLINT    NOT NULL DEFAULT 1,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_pet_states_couple    UNIQUE (couple_id),
    CONSTRAINT chk_hunger_range        CHECK (hunger_level    BETWEEN 0 AND 100),
    CONSTRAINT chk_affection_range     CHECK (affection_level BETWEEN 0 AND 100),
    CONSTRAINT chk_experience_positive CHECK (experience_points >= 0),
    CONSTRAINT chk_level_positive      CHECK (level >= 1)
);

CREATE INDEX idx_pet_states_couple ON pet_states (couple_id);

-- ============================================================
-- POST-ITS  (tablero de consola)
-- pos_x / pos_y almacenan el porcentaje relativo (0.000–100.000)
-- para garantizar compatibilidad entre resoluciones de Android.
-- ============================================================
CREATE TABLE post_its (
    id          UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
    couple_id   UUID            NOT NULL REFERENCES couples (id) ON DELETE CASCADE,
    author_id   UUID            NOT NULL REFERENCES users   (id) ON DELETE RESTRICT,
    content     TEXT            NOT NULL,
    pos_x       DECIMAL(6, 3)   NOT NULL DEFAULT 10.000,
    pos_y       DECIMAL(6, 3)   NOT NULL DEFAULT 10.000,
    color       CHAR(7)         NOT NULL DEFAULT '#FFD700',
    z_index     INTEGER         NOT NULL DEFAULT 0,
    is_pinned   BOOLEAN         NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_pos_x_range   CHECK (pos_x BETWEEN 0.000 AND 100.000),
    CONSTRAINT chk_pos_y_range   CHECK (pos_y BETWEEN 0.000 AND 100.000),
    CONSTRAINT chk_color_hex     CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT chk_content_nonempty CHECK (TRIM(content) <> '')
);

-- Índice compuesto: la query más frecuente es "todos los post-its de una pareja, ordenados por z_index"
CREATE INDEX idx_post_its_couple_z ON post_its (couple_id, z_index DESC);
CREATE INDEX idx_post_its_author   ON post_its (author_id);

-- ============================================================
-- PEARL INVENTORY  (inventario_perlas)
-- Balance agregado + desglose por usuario para la UI.
-- ============================================================
CREATE TABLE pearl_inventory (
    id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    couple_id       UUID        NOT NULL REFERENCES couples (id) ON DELETE CASCADE,
    total_pearls    INTEGER     NOT NULL DEFAULT 0,
    user_a_earned   INTEGER     NOT NULL DEFAULT 0,
    user_b_earned   INTEGER     NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_pearl_inventory_couple UNIQUE (couple_id),
    CONSTRAINT chk_total_pearls_nn       CHECK (total_pearls  >= 0),
    CONSTRAINT chk_user_a_earned_nn      CHECK (user_a_earned >= 0),
    CONSTRAINT chk_user_b_earned_nn      CHECK (user_b_earned >= 0)
);

CREATE INDEX idx_pearl_inventory_couple ON pearl_inventory (couple_id);

-- ============================================================
-- PEARL TRANSACTIONS  (auditoría inmutable)
-- amount puede ser negativo (gasto).
-- ============================================================
CREATE TABLE pearl_transactions (
    id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
    couple_id   UUID        NOT NULL REFERENCES couples (id) ON DELETE CASCADE,
    user_id     UUID        NOT NULL REFERENCES users   (id) ON DELETE RESTRICT,
    amount      INTEGER     NOT NULL,
    reason      VARCHAR(100) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_amount_nonzero CHECK (amount <> 0)
);

CREATE INDEX idx_pearl_tx_couple ON pearl_transactions (couple_id, created_at DESC);
CREATE INDEX idx_pearl_tx_user   ON pearl_transactions (user_id);

-- ============================================================
-- TRIGGER: updated_at automático
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

DO $$
DECLARE tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['users','couples','pet_states','post_its'] LOOP
        EXECUTE format(
            'CREATE TRIGGER trg_%s_updated_at
             BEFORE UPDATE ON %s
             FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
            tbl, tbl
        );
    END LOOP;
END;
$$;

-- ============================================================
-- SEED: función helper para crear el entorno inicial de una pareja
-- ============================================================
CREATE OR REPLACE FUNCTION create_couple_environment(
    p_couple_id UUID
) RETURNS VOID LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO pet_states (couple_id) VALUES (p_couple_id)
        ON CONFLICT (couple_id) DO NOTHING;

    INSERT INTO pearl_inventory (couple_id) VALUES (p_couple_id)
        ON CONFLICT (couple_id) DO NOTHING;
END;
$$;
