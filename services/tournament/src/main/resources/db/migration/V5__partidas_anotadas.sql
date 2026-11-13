-- Partidas anotadas de un torneo presencial (ADR-0003): las jugadas de una mesa, leídas de la foto de la planilla
-- (OCR) o cargadas a mano, validadas contra las reglas. La foto no se guarda: solo lo leído y lo que corrigió el
-- árbitro. Una partida por mesa; queda en borrador hasta que el organizador la publica.
CREATE TABLE annotated_game (
    id             BIGSERIAL    PRIMARY KEY,
    tournament_id  BIGINT       NOT NULL REFERENCES tournament (id) ON DELETE CASCADE,
    pairing_id     BIGINT       NOT NULL UNIQUE REFERENCES pairing (id) ON DELETE CASCADE,
    round_number   INT          NOT NULL,
    board          INT          NOT NULL,
    status         VARCHAR(10)  NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED')),
    source         VARCHAR(10)  NOT NULL CHECK (source IN ('OCR', 'MANUAL')),
    read_moves     TEXT,                                  -- JSON: medias jugadas tal como se leyeron
    fixes          TEXT,                                  -- JSON: índice → SAN que eligió el árbitro
    moves          TEXT,                                  -- SAN separadas por espacio (al publicar)
    created_by     BIGINT       NOT NULL,                 -- playerId del organizador
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    published_at   TIMESTAMPTZ
);
CREATE INDEX idx_annotated_published ON annotated_game (tournament_id, published_at DESC) WHERE status = 'PUBLISHED';
