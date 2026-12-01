# Pong-Coop

El clásico juego de Pong, pero cooperativo para poder jugar con amigos de forma local en dispositivos distintos, con un gran contenido tanto para uno como para dos jugadores.

## Mapa del proyecto

- `frontend/`: página, estilos e interfaz que se ejecutan en el navegador.
  - `frontend/js/main.js`: punto de entrada y coordinación de la experiencia local.
  - `frontend/js/game/`: lógica específica del cliente, como IA local, renderizado y estadísticas de partida.
  - `frontend/js/profiles/`: reglas de perfiles, oro, cosméticos y desbloqueos.
  - `frontend/js/ui/`: componentes auxiliares de interfaz.
  - `frontend/js/network.js`: integración de la interfaz con las salas Wi-Fi.
- `backend/`: servidor HTTP y partidas multijugador.
  - `backend/server.js`: arranque del servidor, API de datos y Socket.IO.
  - `backend/RoomManager.js`: ciclo de vida de salas y coordinación de jugadores.
  - `backend/GameEngine.js`: simulación de las partidas gestionadas por el servidor.
- `shared/game/`: constantes y reglas físicas compartidas por frontend y backend.
- `data/pong_datos.json`: configuración y perfiles persistidos por el servidor.
- `test/`: pruebas automatizadas.

## Dónde se encuentran los aspectos del juego

- **Dificultades y parámetros de IA:** `shared/game/constants.js` (`AI_PROFILES`).
- **Comportamiento de los bots locales:** `frontend/js/game/aiController.js`.
- **Física común de las palas:** `shared/game/physics.js`.
- **Reglas de perfiles, oro y desbloqueos:** `frontend/js/profiles/profileRules.js`.
- **Simulación de partidas Wi-Fi:** `backend/GameEngine.js`.
- **Creación y cierre de salas:** `backend/RoomManager.js`.
- **Persistencia del juego:** `backend/server.js` y `data/pong_datos.json`.

El motor local y el de partidas Wi-Fi siguen siendo distintos: el primero se ejecuta en el navegador y el segundo en el servidor. Las reglas compartidas deben vivir en `shared/`; la interfaz y el renderizado deben permanecer en `frontend/`.

## Comprobaciones

- `npm test`: ejecuta las pruebas.
- `npm run build`: comprueba la sintaxis de los módulos del proyecto.
