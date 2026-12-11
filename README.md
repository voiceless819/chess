# Chess Game Analyzer (Local-First)

Analizador de partidas de ajedrez 100% en navegador con **Stockfish WASM** (Multi-PV) y motor integrado offline (**Motor Local Pro**), libro ECO ampliado (700+ líneas `A00`–`E97`), clasificación de jugadas, explicaciones tácticas y soporte multi-fuente (`.pgn`, `.html` guardados de Chess.com, API pública de Chess.com / Lichess y tablero libre).

## Uso rápido

Abre [index.html](index.html) directamente en tu navegador o sírvelo con cualquier servidor estático local.

## Características principales

- **Motor híbrido:** Stockfish WebAssembly con fallback automático a Motor Local Pro offline.
- **Revisión y explicaciones:** Clasificación de jugadas (Brillante, Genial, Mejor, Excelente, Buena, Libro, Imprecisión, Error, Oportunidad, Error grave), precisión por fase, ACPL, botón **Ver mejor jugada** y modo práctica de errores.
- **Libro ECO ampliado:** Más de 700 líneas y variantes en `js/openings.js` con detección por transposición normalizada hasta el semimovimiento 28.
- **Importación y partidas guardadas:** Carga de archivos `.pgn` (incluyendo archivos multi-partida), `.html` guardados de Chess.com, APIs públicas de Chess.com y Lichess, historial local persistente y exportación a PGN anotado.
- **Audio y personalización:** Efectos de sonido Web Audio en múltiples estilos, rotación de tablero, temas visuales y soporte bilingüe (`ES` / `EN`).

## Créditos y atribuciones

- **Stockfish** (GPL-3.0) — The Stockfish Developers (`github.com/official-stockfish/Stockfish`)
- **Chess Analyzer Pro** (GPL-3.0) — Utkarsh Tiwari `@imutkarsht` (`github.com/imutkarsht/Chess_analyzer`)
- Inspiración en la comunidad open-source (`github.com/topics/chess-analysis`) y diseño visual inspirado en **Chess.com** (herramienta independiente, no afiliada).
