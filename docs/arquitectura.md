# Arquitectura y mapa del código

## Fronteras principales

- `frontend/`: página, estilos e interfaz que se ejecutan en el navegador.
- `backend/`: servidor HTTP, persistencia y partidas multijugador por Wi-Fi.
- `shared/`: constantes y reglas físicas que comparten el navegador y el servidor.
- `data/`: datos persistidos, incluidos ajustes y perfiles.
- `test/`: pruebas automatizadas.

El motor local se ejecuta en el navegador; el motor de las partidas Wi-Fi se ejecuta en el servidor. No son el mismo motor. Mantén en `shared/` únicamente las reglas que necesiten ambos lados.

## Dónde cambiar cada aspecto

- **Dificultades y parámetros de IA:** `shared/game/constants.js` (`AI_PROFILES`).
- **Comportamiento de los bots locales y sus predicciones:** `frontend/js/game/aiController.js`.
- **Física común de las palas:** `shared/game/physics.js`.
- **Reglas de perfiles, oro, colores exclusivos y desbloqueos:** `frontend/js/profiles/profileRules.js`.
- **Resultados y progresión de partidas locales:** `frontend/js/game/matchStats.js`.
- **Simulación de partidas Wi-Fi:** `backend/GameEngine.js`.
- **Creación, unión y cierre de salas:** `backend/RoomManager.js`.
- **Arranque HTTP, API y almacenamiento JSON:** `backend/server.js`.
- **Interfaz, menús y coordinación de partidas locales:** `frontend/js/main.js`.
- **Interfaz auxiliar:** `frontend/js/ui/`.
- **Comunicación del navegador con las salas Wi-Fi:** `frontend/js/network.js`.
- **Datos actuales:** `data/pong_datos.json`.

## Organización por carpetas

```text
backend/
  GameEngine.js
  RoomManager.js
  server.js
data/
  pong_datos.json
docs/
  arquitectura.md
  debug-y-pruebas.md
  guia-jugador.md
frontend/
  css/
  js/
    game/
    profiles/
    ui/
shared/
  game/
test/
```

Al añadir una funcionalidad, coloca las reglas de juego en el módulo responsable, la presentación en `frontend/` y cualquier regla realmente compartida en `shared/`.
