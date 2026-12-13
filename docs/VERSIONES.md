# Versiones y registro de cambios

Cada entrega se publica como una versión numerada con su lista de cambios en
[CHANGELOG.md](../CHANGELOG.md): `v0.1.0` (entrega 1), `v0.2.0` (entrega 2), `v0.3.0`
(entrega 3) y `v1.0.0` (entrega final).

## Cómo se numera

Se usa [Versionado Semántico](https://semver.org/lang/es/): `MAYOR.MENOR.PARCHE`.

| Sube       | Cuándo                                                          | Ejemplo           |
| ---------- | --------------------------------------------------------------- | ----------------- |
| **PARCHE** | Solo correcciones de errores                                    | `1.0.0` → `1.0.1` |
| **MENOR**  | Funcionalidades nuevas que no rompen lo existente (entregas)    | `1.0.1` → `1.1.0` |
| **MAYOR**  | Cambios que rompen la API o exigen pasos manuales al actualizar | `1.4.2` → `2.0.0` |

El backend y el frontend llevan **siempre el mismo número** de versión (campo `version` de cada
`package.json`).

## Día a día: anotar cada cambio

Todo PR que cambie algo visible (una funcionalidad, una corrección, un endpoint) agrega una línea
en la sección `## [Sin publicar]` del CHANGELOG, en el grupo que corresponda:

- `### Agregado`: funcionalidades nuevas.
- `### Cambiado`: cambios en algo que ya existía.
- `### Corregido`: errores arreglados.
- `### Eliminado`: lo que se quitó.

Cada línea se escribe pensando en quien usa la app, en español, y termina con el número del issue,
p. ej. `- Pantalla para reservar (#24).` No hace falta anotar refactorizaciones, pruebas ni
cambios internos de CI.

## Publicar una versión

Lo hace una sola persona, desde `main` actualizado y con la CI en verde.

1. Crea la rama de la versión:

   ```bash
   git checkout main && git pull
   git checkout -b chore/release-v1.1.0
   ```

2. En `CHANGELOG.md`:
   - Cambia `## [Sin publicar]` por `## [1.1.0] - AAAA-MM-DD` (fecha de hoy) y deja arriba una
     sección `## [Sin publicar]` vacía para lo que venga.
   - Actualiza los enlaces del final:

     ```md
     [Sin publicar]: https://github.com/JU4N3S14/Desarrollo_2/compare/v1.1.0...HEAD
     [1.1.0]: https://github.com/JU4N3S14/Desarrollo_2/compare/v1.0.0...v1.1.0
     ```

3. Sube la versión en los dos `package.json` (también actualiza los `package-lock.json`):

   ```bash
   (cd backend && npm version 1.1.0 --no-git-tag-version)
   (cd frontend && npm version 1.1.0 --no-git-tag-version)
   ```

4. Commit y PR, como cualquier otro cambio:

   ```bash
   git commit -am "chore(release): v1.1.0"
   git push -u origin chore/release-v1.1.0
   ```

5. Cuando el PR esté fusionado, crea la etiqueta sobre `main` y súbela:

   ```bash
   git checkout main && git pull
   git tag -a v1.1.0 -m "v1.1.0"
   git push origin v1.1.0
   ```

Al subir la etiqueta, el flujo [`release.yml`](../.github/workflows/release.yml) comprueba que el
backend y el frontend tienen esa versión y que el CHANGELOG tiene su sección. Luego crea el
**Release** en GitHub con esas notas. Si algo no coincide, el flujo falla y no se publica nada:
corrige, borra la etiqueta (`git push --delete origin v1.1.0 && git tag -d v1.1.0`) y repite el
paso 5.
