-- users — V6: lista de interés de la portada («Quiero usar ChessQuery en mi club / colegio»).
-- Sirve para validar la idea antes del lanzamiento (docs/marca/validacion.md). Guarda solo lo necesario para
-- contactar (Ley 21.719): nombre de la organización, comuna y correo, con la fecha del consentimiento explícito.
-- El correo nunca se comparte con terceros; una fila por correo y tipo (repetir el envío la actualiza).
CREATE TABLE interest_signup (
    id                BIGSERIAL PRIMARY KEY,
    kind              VARCHAR(16)  NOT NULL CHECK (kind IN ('CLUB', 'SCHOOL', 'PLAYER')),
    organization_name VARCHAR(120) NOT NULL,
    commune           VARCHAR(80),
    email             VARCHAR(254) NOT NULL,
    consent_at        TIMESTAMPTZ  NOT NULL,
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX interest_signup_email_kind ON interest_signup (lower(email), kind);
