# ADR 0006 — Despliegue

- **Estado:** Pendiente: Pages descartado por el humano; alternativa por decidir
- **Fecha:** 2026-12-05
- **Relacionado:** issue #213 (M8-T06) · issue #215 (decidir plataforma)

## Contexto

El juego es una página estática (Vite genera `dist/` con HTML, JS y los recursos de `public/`: modelos
`.glb` y texturas). No necesita servidor. El plan contemplaba GitHub Pages, pero el humano lo descartó, así
que la plataforma de alojamiento queda **sin decidir**. Este ADR no elige ninguna.

## Ya preparado

- **Build estático con rutas relativas:** `base: './'` en `vite.config.ts`. Los recursos en tiempo de
  ejecución se piden con `import.meta.env.BASE_URL` (`src/world/materiales.ts`,
  `src/world/personaje/modelo.ts`, `src/world/edificios/carga.ts`), así que el build funciona en la raíz o en
  cualquier subruta. Comprobado sirviendo con `vite preview --base /subruta/`: HTML, JS, `.glb` y texturas
  responden 200.
- **Artefacto en la CI:** el workflow `ci.yml` sube `dist/` como artefacto `dist` tras el build.

## Falta

- Elegir plataforma y automatizar el despliegue (issue #215). Cuando se decida, se actualiza este ADR.
- Si la plataforma exige otra base (p. ej. dominio propio), basta con ajustar `base`.

## Despliegue

```
npm run build     # genera dist/
npm run preview   # sirve dist/ en local para probarlo
```

Para probar una subruta: `npx vite preview --base /subruta/` y abrir `http://localhost:4173/subruta/`.
Cualquier servidor de ficheros estáticos puede servir `dist/`.
