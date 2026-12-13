# ADR-0004: Metodología AI-DLC para el desarrollo asistido por agentes

- **Estado:** Aceptada (2026-12-13)
- **Decide:** Agustín Garrido

## Contexto

ChessQuery pasa de prototipo académico a **producto que se quiere fundar**: un MVP con marca propia para validar la
idea con clubes y colegios. Gran parte del trabajo lo hace un agente (Claude Code). Hasta ahora cada sesión partía
de un plan suelto en `~/.claude/plans/` y de notas de memoria; los requisitos, las decisiones y las pruebas quedaban
repartidos entre el chat, los commits y `docs/`. Con un equipo que crece y una demo para partes interesadas hace
falta un ciclo con **trazabilidad** (requisito → historia → unidad → código → prueba) y **gates de aprobación humana**.

## Decisión

1. Se adopta **AI-DLC** (AI-Driven Development Life Cycle, [awslabs/aidlc-workflows](https://github.com/awslabs/aidlc-workflows),
   licencia MIT-0), versión **2.12.0**, configurada para Claude Code (`aidlc config --harness claude`).
2. El trabajo nuevo se inicia con `/aidlc <perfil>`:
   - **`mvp`** para el MVP fundacional (Inception y Construction, sin la fase de Operación);
   - **`bugfix`** y **`refactor`** para correcciones y limpiezas acotadas;
   - **`infra`** para cambios de Terraform (el agente sigue sin aplicar: propone `terraform plan`).
3. **Precedencia:** `CLAUDE.md` de la raíz y los ADR de `docs/adr/` mandan sobre las reglas genéricas de AI-DLC. Las
   reglas del proyecto se copiaron a `aidlc/spaces/default/memory/project.md` (rama de integración `develop`, commits
   sin co-autoría, Ley 21.719, eventos documentados antes, Terraform sin `apply` del agente).
4. **Qué se versiona:** el armazón `.claude/` (agentes, skills, hooks, herramientas), `aidlc/spaces/` (memoria y
   registro de cada trabajo) y los bloques de AI-DLC en `.gitignore` y `.gitattributes`. Los archivos de trabajo local
   (`aidlc/active-space`, sesiones, memoria activa) quedan ignorados por el bloque que agrega la herramienta.
5. Los artefactos de producto que ya existen siguen en `docs/` (historias de usuario en `docs/producto/`, marca en
   `docs/marca/`). AI-DLC los referencia en vez de duplicarlos.

## Consecuencias

- **A favor:** decisiones y aprobaciones auditadas en el repo; el mismo método sirve a quien use Claude Code, Kiro,
  Cursor o Codex en el equipo; los gates evitan que el agente avance sin validación en lo que importa (alcance, diseño).
- **En contra:** ~15 MB de armazón en `.claude/` (las herramientas en TypeScript se ejecutan con el binario `aidlc`);
  más ceremonia por trabajo, que se controla eligiendo el perfil (`bugfix` y `refactor` son livianos).
- **Instalación por persona:** `curl -fsSL https://github.com/awslabs/aidlc-workflows/releases/latest/download/install.sh | sh`
  (sin sudo; verifica SHA-256; deja `aidlc` en `~/.local/bin`). Luego, en el repo, `aidlc doctor`. Claude Code pide
  aprobar los hooks del proyecto la primera vez y hay que reiniciarlo.
- **CI:** no se agrega ningún paso al pipeline. Si más adelante se quiere validar `aidlc doctor` en el CI, se enmienda
  este ADR.
