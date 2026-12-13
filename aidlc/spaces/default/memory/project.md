# Project-Level Rules

> Project-specific specialisation and corrections. Loaded after `org.md` and
> `team.md` as strict-additive guidance.
> Populated by practices-discovery and the self-learning loop.
>
> Use sparingly: most teams don't need a project layer. Reach for it
> only when this specific project needs stable, durable guidance beyond the
> team practice (for example, package-specific release checks or an additional
> regression suite for a legacy component).

## Way of Working

<!-- Project-specific specialisation. Example: -->
<!-- This monorepo requires package-scoped branch names and a package owner -->
<!-- review in addition to the team's normal merge policy. -->
<!-- A project that merges into another branch than team.md names says so on its own line, read before team.md's: -->
<!-- - **Integration branch**: develop -->

- **Integration branch**: develop
- Las reglas de `CLAUDE.md` (raíz) y los ADR de `docs/adr/` mandan sobre cualquier regla genérica de AI-DLC.
- `main` protegida; se trabaja en `develop` y ramas `feature/*`, todo por PR con CI verde.
- Commits en español, cortos, con foco funcional y **sin trailers de co-autoría**.
- Comentarios, docstrings y documentación en español latino.

## Walking Skeleton

<!-- Project-specific specialisation. Example: -->
<!-- The walking skeleton must exercise the legacy service adapter as well -->
<!-- as the new service boundary. -->

## Testing Posture

<!-- Project-specific specialisation. -->

- `make test` siempre con `clean`; cobertura ≥ 90 % por módulo (gate de CI); CCN ≤ 10 (`make complexity`).
- Web: axe (WCAG AA) en cada página y presupuesto de bundle; recorridos E2E con `make e2e` contra el stack local.

## Guard Policy

<!-- Project-specific. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

<!-- Project-specific specialisation. -->

- IaC = Terraform (`infra/terraform`, entornos `academy` y `aws`). El agente no ejecuta `terraform apply/destroy`
  ni comandos AWS que creen, modifiquen o borren recursos: propone `terraform plan`.

## Code Style

<!-- Project-specific specialisation. -->

## Tech Stack

<!-- Technology choices locked for this project. -->

- Java 21 / Spring Boot 3.5 (`services/`, `libs/`), Python 3.12 (`etl/`), React 18 + TypeScript (`apps/web`,
  `packages/ui-lib`), PostgreSQL 16 (un schema por servicio, Flyway), SNS/SQS con envelope `ChessEvent`.

## Decided

<!-- Decisions made in earlier stages that should not be re-asked. -->
<!-- Format: DECIDED: [decision] (Stage [slug], [date]) -->

DECIDED: identidad visual «Club» (V2, cálida y de aula, claro principal con oscuro opcional) (fundación, 2026-12-13)
DECIDED: estructura del front mezcla: B «Bolsillo» para el jugador, A «Consola» para el organizador con «modo mesa» (fundación, 2026-12-13)
DECIDED: el MVP sirve para fundar la marca ChessQuery y validar la idea con clubes y colegios (fundación, 2026-12-13)

## Scope Overrides

<!-- Custom scope rules for this project. -->

## Forbidden

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: - NEVER [behavior] (affirmed [date]) -->
<!-- Example: - NEVER throw exceptions across service layer boundaries (affirmed 2026-05-17) -->

- NEVER enviar a terceros RUT, email, fecha de nacimiento ni género (Ley 21.719); de terceros solo `birth_year` y `rut_hash`
- NEVER tomar la identidad del body o la URL: siempre de `@CurrentUser UserPrincipal`
- NEVER publicar un evento nuevo sin documentarlo antes en `docs/events.md`

## Mandated

<!-- Populated by practices-discovery affirmation gate. -->
<!-- Format: - ALWAYS [behavior] (affirmed [date]) -->
<!-- Example: - ALWAYS use Result<T,E> for fallible operations in service layer (affirmed 2026-05-17) -->

## Corrections

<!-- Project-specific corrections from human feedback. -->
<!-- Format: NEVER/ALWAYS [behavior] (learned [date]) -->
