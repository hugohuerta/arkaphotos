# OBJETIVOS · ARKAPHOTO

Redactado en la adopción del protocolo 1.5 (v0.28.0 · 2026-12-17). Solo recoge lo que consta en `docs/ESTADO.md` y `README.md`; las metas medibles las fija Hugo.

## Objetivos que constan

| # | Objetivo | Estado |
|---|---|---|
| 1 | Tener cada lote completo: detectar las posiciones faltantes y traerlas del origen | en operación (Carga fotos, Carga de URL, cola) |
| 2 | Encontrar cualquier foto por clasificación, tag, formato o texto | en operación (Galerías) |
| 3 | Conservar la mejor versión disponible de cada foto (PNG sobre JPG) | en operación (`/api/mejorar`) |
| 4 | Saber cuánto ocupa y cuánto cuesta el almacenamiento | en operación (Inicio) |
| 5 | Navegar sin gastar transferencia en originales | en operación desde v0.27.0 (miniaturas) |
| 6 | Acceso solo para quien debe entrar, con el bucket cerrado | en operación desde v0.3.0 |
| 7 | No perder las fotos: copia del bucket en un segundo destino | **pendiente** (ESTADO §3.6) |
| 8 | Que la descarga masiva avance sin tener la pestaña abierta | pendiente (ESTADO §3.6) |

## Objetivos de operación que agrega el protocolo 1.5

| # | Objetivo | Estado |
|---|---|---|
| 9 | Saber en Sistema qué protocolo sigue el proyecto y cuándo se actualizó el repo | entregado en v0.28.0 |
| 10 | Revisión de seguridad cada 90 días, respaldo externo cada 30 y prueba de restauración cada 180 | pendientes: ninguno se ha ejecutado |
| 11 | Completar la base mínima (bitácora, usuarios desde la app, entrada por el portal, Roadmap) | pendiente; ver `CLAUDE.md` §12 |

## Por definir (NO CONSTA)

- Metas con número y fecha para cualquiera de los anteriores.
- RPO y RTO (`docs/OPERACION.md` §3).
- Si el destino principal de las fotos sigue en Supabase Storage o pasa a R2 (ESTADO §3.6).
