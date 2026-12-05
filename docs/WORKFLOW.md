# Flujo de trabajo

1. Cada tarea es un **issue**. Un issue = una rama = un PR.
2. Ramas: `feat/<n>-descripcion`, `fix/<n>-descripcion`, `docs/...`, `ci/...`
   (ejemplo: `feat/12-rooms-crud`).
3. Commits en Conventional Commits: `feat`, `fix`, `docs`, `test`, `refactor`,
   `chore`, `ci`. Ejemplo: `feat(backend): agrega CRUD de habitaciones`.
4. Antes de empezar: `git checkout main && git pull`, y crea tu rama desde ahí.
5. PRs pequeños (idealmente de menos de un día de trabajo).
6. Todo PR lo revisa **otro** integrante. Nadie aprueba su propio PR.
7. Nunca se sube `.env`. Solo `.env.example` con valores falsos.
8. Si cambias una entidad: genera la migración con tu rama actualizada con `main`.
   Nunca edites una migración que ya está en `main`; crea una nueva.
9. Si usas IA, se declara en el README. Todos deben poder explicar su código.
