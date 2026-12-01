# Registro de cambios

## 2026-12-02

- Se dieron patrones propios a los jefes sin cambiar el comportamiento de Fácil, Normal ni Difícil. LURK alterna entre acecho y guardia; ROGER elige una fase inicial variable para el movimiento de sus ROGY y cambia de patrón durante la partida. Los movimientos usan velocidades controladas en vez de volver a sortearlas en cada rebote. Verificación: las 47 pruebas y `npm run build` pasaron.
- Los indicadores de estado de LURK y ROGER ahora solo se muestran al activar el debug con `Shift+D`. Se documentaron sus efectos y se corrigió la alternancia de las zonas de guardia de LURK.

## 2026-12-01

- Se reorganizó la documentación en una portada breve y guías separadas para jugadores, debug/pruebas y arquitectura. Se añadieron instrucciones de inicio, modos y controles, herramientas de depuración y un índice para localizar las reglas del juego.
- Se reorganizaron las reglas compartidas de física y dificultad en `shared/game/`, y se separaron de `main.js` la IA local y las reglas de perfiles, oro y desbloqueos. Se documentó el mapa de responsabilidades y se añadieron pruebas para los módulos extraídos. Verificación: las 44 pruebas y la comprobación de sintaxis pasaron.
- Se amplió la mesa de juego en pantallas grandes, conservando su proporción y el ajuste al espacio disponible.

## 2026-11-30

- El borde de la estrella por derrotar legítimamente a LURK ahora usa su color carmesí; se mantiene el color de la estrella de ROGER.
- Se aumentó el tamaño de los nombres de color y pala, y se colocaron estrellas algo mayores junto al nombre de cada jugador. Validación: 37 pruebas aprobadas y build correcto.
- Se sustituyeron los códigos hexadecimales del perfil por nombres legibles y se dio más protagonismo al oro. También se compactó la fila de color, pala y estrellas. Validación: 37 pruebas aprobadas y build correcto.
- Se renovó el perfil del menú y se movió encima del panel principal. Ahora muestra nombre, color actual, pala equipada, estrellas y oro de los jugadores que participan en el modo elegido; en espectador indica que no hay perfiles humanos activos. Se añadieron pruebas de modo, skin y vista móvil. Validación: 37 pruebas aprobadas y build correcto.
- Se ampliaron y estabilizaron las pruebas de un jugador para menús, controles, pausa, estadísticas y debug; la suite completa terminó con 36 pruebas aprobadas y la comprobación de build pasó.
- Se estableció este registro para anotar en lenguaje natural los cambios relevantes que el asistente realice en el proyecto.
