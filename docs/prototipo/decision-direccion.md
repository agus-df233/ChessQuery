# Decisión: dirección de estructura del front

**Estado:** pendiente de validación.

**Prototipo:** https://claude.ai/artifact/NnZaJJCfXE3TvVfW92WWqU (privado; se comparte desde su menú)

**Índice:** `docs/prototipo/indice-vistas.pdf`

## Qué se compara

Dos direcciones de estructura e interacción sobre las mismas 61 vistas. Usan los mismos datos y los mismos tokens
neutros. El look queda para el agente de diseño (`prompt-agente-diseno-visual.md`).

| | A · Consola (evolución de lo actual) | B · Bolsillo (móvil primero) |
|---|---|---|
| Navegación | menú lateral con selector Jugador/Organizador; cajón en el celular | pestañas inferiores; en web, pestañas arriba |
| Inicio | tarjetas: «Te toca», ELO por ritmo, progreso, ficha, próximos | muro «lo que sigue» por prioridad y botón «Jugar» |
| Avisos | campana con panel desplegable; toast abajo a la derecha | pestaña «Avisos»; toast arriba |
| Capas | diálogo centrado | hoja inferior (móvil) o panel lateral (web) |
| Organizador | tabla de mesas con selector de resultado | «modo mesa»: una mesa a la vez, resultado en 2 toques |

## Cómo validar

1. Abre el prototipo y, en «Guion y checklist», recorre los 6 guiones en A y en B, en Web y en Móvil:
   1. jugador nuevo;
   2. organizadora prepara el torneo;
   3. torneo en juego;
   4. planilla con OCR;
   5. clase en el colegio;
   6. avisos, cuenta y sistema.
2. Prueba los estados con la barra de demo: vacío, cargando, error, sin conexión y sesión expirada. Prueba también
   los avisos con «Disparar evento».
3. Marca la checklist y la preferida por flujo. «Copiar resumen» deja el texto para pegarlo abajo.

## Resultado

```
(pegar aquí el resumen del prototipo)
```

**Decisión:** _A / B / mezcla por flujo_

**Cambios pedidos a la estructura:**

-

**Siguiente paso:**
1. Completar el bloque «DIRECCIÓN ELEGIDA» de `prompt-agente-diseno-visual.md`.
2. Correr el agente de diseño (V1 «Torneo» y V2 «Club»).
3. Elegir la versión visual.
4. Armar el plan de refinación del front por fases.
