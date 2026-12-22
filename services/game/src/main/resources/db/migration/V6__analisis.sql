-- Análisis guardados: una partida o posición con sus variantes, en PGN. Son privados de su dueño salvo que cree un
-- enlace. Se borran con la cuenta (player.deleted) y siguen a la persona si une dos perfiles (player.merged).
CREATE TABLE analysis (
    id           BIGSERIAL    PRIMARY KEY,
    owner_id     BIGINT       NOT NULL,               -- playerId de users (sin FK entre schemas)
    title        VARCHAR(120) NOT NULL,
    pgn          TEXT         NOT NULL CHECK (octet_length(pgn) <= 102400),
    share_token  VARCHAR(32)  UNIQUE,                 -- aleatorio (128 bits); nulo = no compartido
    created_at   TIMESTAMPTZ  NOT NULL,
    updated_at   TIMESTAMPTZ  NOT NULL
);
CREATE INDEX idx_analysis_owner ON analysis (owner_id, updated_at DESC);
