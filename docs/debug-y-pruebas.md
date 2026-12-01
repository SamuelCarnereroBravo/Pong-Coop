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

En los duelos contra jefes, `Shift` + `D` también muestra u oculta los indicadores de estado en la parte superior de la pista. Sin debug no se muestran.

### Qué indican los estados de los jefes

- **LURK — Acecho:** cuando la bola vuelve hacia LURK, apunta a su altura prevista de llegada, con un pequeño desplazamiento fijo que alterna entre intercambios.
- **LURK — Guardia:** en intercambios alternos, se coloca primero en una zona vertical fija. Esa zona cambia entre el 35 % y el 65 % de la pista en cada fase de guardia. Cuando la bola está a 220 px o menos, vuelve a seguir su trayectoria prevista.
- **LURK — Golpe inminente:** el indicador aparece cuando la bola se acerca a 300 px de LURK. No es una carga nueva: todos los golpes de LURK siguen acelerando la bola un 42 %, como antes.
- **ROGER — Oleada:** los ROGY recorren sus carriles en sus direcciones base y a velocidad base.
- **ROGER — Contracorriente:** los ROGY invierten sus direcciones y se mueven al 80 % de su velocidad base.
- **ROGER — Embestida:** recuperan las direcciones base y se mueven al 115 % de su velocidad base.

ROGER elige una de las tres fases al comenzar el duelo y la cambia cada siete segundos; el indicador avisa de la siguiente fase durante el último segundo y medio. Los cambios afectan el movimiento de los ROGY, no su posición horizontal ni la estrategia de la pala principal de ROGER, que sigue apuntando a la bola con pequeños desplazamientos previsibles.

Las partidas en las que se activa el debug no actualizan las estadísticas normales. El panel está pensado para pruebas manuales, no para medir resultados legítimos.

## Comprobaciones automatizadas

Desde la carpeta del proyecto:

- `npm test`: ejecuta las pruebas unitarias, de servidor y de flujos en navegador.
- `npm run build`: comprueba la sintaxis de los módulos del proyecto.

Estas pruebas son independientes del debug manual descrito arriba.
