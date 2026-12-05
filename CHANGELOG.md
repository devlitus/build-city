# Registro de cambios

Todos los cambios notables de Raíces 3D. El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [versionado semántico](https://semver.org/lang/es/).

## [0.1.0] — Fase 1 · MVP «Primera cosecha 3D»

Primera versión jugable. Se agrupa por hito (M0–M8). M8 reúne las PR #216, #217, #218, #220, #224, #228 y #229.

### M0 · Cimientos

- Proyecto base con Vite, TypeScript, Preact y three.js (M0-T01, #9).
- Integración continua: lint, formato, tipos, tests y build (M0-T02, #11).
- Escena 3D mínima (M0-T04, #12) y paleta y material compartido (M0-T06, #18).
- Copia del núcleo de Raíces: lógica pura y determinista por comandos (M0-T03, #14).
- Bucle de juego y almacén del estado (M0-T05, #21).
- ADRs iniciales (M0-T07, #15).

### M1 · El valle 3D

- Datos del valle a escala 3D (M1-T01, #44) y altura del terreno (M1-T02, #34).
- Malla del terreno por trozos (M1-T03, #38) y río (M1-T04, #42).
- Árboles, rocas y hierba instanciados (M1-T05, #53).
- Montañas, cielo y niebla (M1-T06, #39).
- Pueblo provisional con plaza, casas, campanario y camino (M1-T07, #37).
- Cámara libre de depuración (M1-T08, #33).
- Escena y terreno al estilo PBR con texturas propias (M1-T09, #55).

### M2 · Personaje y tiempo

- Granjero con animación (M2-T03, #67) que sigue la altura del terreno (M2-T02, #75).
- Movimiento continuo con colisiones círculo-cajas (M2-T01, #77).
- Control y cámara en tercera persona (M2-T04, #79).
- Reloj del juego, pausa y velocidades (M2-T05, #69).
- Luz del día (M2-T06, #66) y sombras que siguen a la cámara (M2-T07, #72).
- HUD mínimo con reloj (M2-T08, #74).

### M3 · Recolección

- Apuntar al objetivo (M3-T01, #99) y barra de herramientas (M3-T02, #100).
- Talar y picar con tocón y aviso de mochila llena (M3-T03, #114).
- Efectos de golpe, caída y rotura (M3-T04, #124).
- Energía en el HUD y desmayo (M3-T05, #119).
- Plantones y replantar (M3-T06, #125).
- Aviso contextual y mensaje al recoger (M3-T07, #117).

### M4 · Parcelas y Modo Plano

- Modo Plano en el núcleo (M4-T01, #106) y transición de cámara Vida ↔ Plano (M4-T02, #113).
- Rejilla, lindes y desaturación (M4-T03, #110).
- Selección de parcela con el ratón (M4-T04, #96), panel de parcela y compra (M4-T05, #109).
- Mojones y carteles físicos (M4-T06, #122).
- Dinero en el HUD (M4-T07, #120) y aviso para comprar la parcela al apuntar fuera de una propia (#141).

### M5 · Zonas y construcción

- Pintar zonas en el Modo Plano (M5-T01, #159).
- Catálogo de edificios 3D (M5-T02, #165) y modelos de los edificios (M5-T07, #158).
- Fantasma, rotación y validación al construir (M5-T03, #175).
- Suelo bajo los edificios (M5-T04, #173).
- Obra visible por etapas (M5-T05, #180).
- Mover y demoler edificios (M5-T06, #181).

### M6 · Vallas y caminos

- Vallas (M6-T01, #197) con forma automática (M6-T02, #196) y caminos en el núcleo (M6-T04, #198).
- Dibujar vallas y caminos arrastrando en el Modo Plano (M6-T03, #201).
- Dibujo 3D de vallas y caminos (M6-T05, #202).
- Colisión con vallas y puertas (M6-T06, #200).

### M7 · Cultivos

- Herramientas de cultivo en 3D: arar, sembrar, regar y cosechar (M7-T01, #163).
- Modelos por fase de crecimiento (M7-T02, #157) y plantas instanciadas (M7-T03, #166).
- Tierra arada y regada (M7-T04, #168).
- Regadera mejorada 3×3 (M7-T05, #160).
- Atajo F7 y contador para la prueba de rendimiento (M7-T06, #174).
- Aviso de por qué no se puede arar o sembrar (#207).

### M8 · Economía y guardado

- Caja de envío: depositar y cobrar lo vendido al cambiar de día (M8-T01, #217).
- Dormir con E (cama, puerta de la casa, tienda o entrada del valle) y resumen de la noche con ventas, obras, cultivos listos y marchitas; también tras desmayarse (M8-T02, #229).
- Guardado en el navegador con copias rotativas (M8-T03, #218).
- Exportar e importar la partida y conectar «Continuar» (M8-T04, #224).
- Pantalla de título y ajustes (M8-T05, #216).
- Build estático con rutas relativas, artefacto `dist` en la CI y ADR 0006 (M8-T06, #220).
- Pasada del rompedor sobre la caja de envío y el guardado (#228).
- Notas de versión y este registro de cambios (M8-T07, #214).

### Pendiente

- Alojamiento público del juego (#215): sin URL de pruebas por ahora.
