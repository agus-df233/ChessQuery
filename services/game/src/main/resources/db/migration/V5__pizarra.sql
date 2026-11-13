-- Pizarra del docente en cada sala: un tablero libre para armar posiciones de ejercicios y analizar. La sala entera
-- la ve en vivo (sube room.version, como cualquier cambio de la sala). Se guarda la línea completa:
--   demo_fen    posición de partida (la que armó el docente; por omisión, la inicial)
--   demo_moves  jugadas desde ahí, en SAN separadas por espacio
--   demo_cursor cuántas de esas jugadas se están mostrando (para ir y volver en la línea)
--   demo_marks  flechas y casillas marcadas (JSON que solo interpreta la web)
--   demo_note   nota corta para la sala; demo_visible: si los alumnos la ven (el docente puede prepararla oculta)
ALTER TABLE room
    ADD COLUMN demo_fen     VARCHAR(100),
    ADD COLUMN demo_moves   TEXT,
    ADD COLUMN demo_cursor  INT          NOT NULL DEFAULT 0,
    ADD COLUMN demo_marks   VARCHAR(2000),
    ADD COLUMN demo_note    VARCHAR(280),
    ADD COLUMN demo_visible BOOLEAN      NOT NULL DEFAULT FALSE;
