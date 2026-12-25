# Ciber — guía para agentes

## Reglas
- Sin comentarios en el código: nombres claros y funciones chicas.
- La hora y la plata las decide `caja/servidor/domain`. El puesto solo obedece y cuenta hacia atrás.
- La caja escucha en `127.0.0.1`; las PCs solo llegan al puerto 4101. No abras la API de la caja a la red.
- Nunca pruebes el bloqueo de verdad en la Mac: usá `CIBER_VENTANA=1` con la compilación de desarrollo.

## Repo
- `caja/`: `servidor/` (Node 24 corre TypeScript directo, Hono, `node:sqlite`, `ws`) y `web/` (React + Vite).
- `puesto/`: `nucleo/` (Rust sin Tauri: conexión, tiempo, PIN), `src-tauri/` (ventanas, teclado, arranque) y `src/` (pantallas).
- Caja: `npm start` → http://localhost:4100. Datos en `caja/datos/`, o en `DATA_DIR`.
- Tests: `npm test`. Tipos y capas: `npm run check`.
- Instalador de Windows desde la Mac: `npm run installer` → `instaladores/`. Necesita `brew install mingw-w64 makensis` y `rustup target add x86_64-pc-windows-gnu`.
- Los instaladores que se publican los arma GitHub Actions (`.github/workflows/instaladores.yml`) al subir un tag `v*`.
