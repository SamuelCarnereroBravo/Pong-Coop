# Debug y pruebas

Esta página separa las herramientas manuales dentro del juego de las pruebas automatizadas del proyecto.

## Debug del menú

Desde el menú, pulsa `Shift` + `M` para mostrar u ocultar el panel de debug. Permite seleccionar un perfil y probar estrellas, desbloqueables, dificultades y el oro del perfil (`+100` o reinicio a `0`).

**El panel modifica y guarda el perfil seleccionado.** Para experimentar, usa un perfil de prueba. El oro de este panel es una herramienta de prueba, no una recompensa de partida.

## Debug durante una partida

Pulsa `Shift` + `D` para mostrar u ocultar la telemetría. Mientras el panel está activo durante una partida local, estos controles permiten modificar algunos valores:

- `+` / `-`: aumentar o reducir la altura de la pala del jugador 1.
- `0`: restaurar la altura original de esa pala.
- `B`: añadir cinco toques al rally y actualizar la velocidad.
- `R`: reiniciar los toques del rally y la velocidad inicial.

Las partidas en las que se activa el debug no actualizan las estadísticas normales. El panel está pensado para pruebas manuales, no para medir resultados legítimos.

## Comprobaciones automatizadas

Desde la carpeta del proyecto:

- `npm test`: ejecuta las pruebas unitarias, de servidor y de flujos en navegador.
- `npm run build`: comprueba la sintaxis de los módulos del proyecto.

Estas pruebas son independientes del debug manual descrito arriba.
