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
10. Si tu PR cambia algo visible, anótalo en `## [Sin publicar]` de `CHANGELOG.md`.
    Cómo se numeran y publican las versiones: [VERSIONES.md](VERSIONES.md).

## Integración continua (CI)

`.github/workflows/ci.yml` corre en cada PR (sin importar a qué rama apunte) y en cada push a `main`,
con trabajos en paralelo:

| Trabajo | Qué revisa |
|---|---|
| Backend · lint | ESLint + oxlint y que compile (`npm run lint`, `npm run build`) |
| Backend · unitarias + cobertura | `npm run test:cov`; falla si la cobertura de ramas baja del 70 % |
| Backend · e2e | Levanta PostgreSQL, corre migraciones y `npm run test:e2e` |
| Frontend · lint | `npm run lint` (ESLint + angular-eslint) |
| Frontend · pruebas + build | `npm run test:ci` y `npm run build` |
| CI OK | Resume todos los anteriores; es el check obligatorio de `main` |

Antes de abrir un PR, corre en local lo mismo que la CI:

```bash
cd backend && npm run lint && npm run test:cov && npm run test:e2e
cd ../frontend && npm run lint && npm run test:ci && npm run build
```

### Protección de `main` (la configura el dueño del repo)

Settings → Branches → Add rule (o Rulesets) para `main`:
- Require a pull request before merging, con **1 aprobación**.
- Require status checks to pass: marcar **CI OK**.
- Require branches to be up to date before merging.
- Block force pushes y no permitir borrar la rama.
