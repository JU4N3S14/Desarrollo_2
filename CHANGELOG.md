# Registro de cambios

Todos los cambios importantes de Hotel Bahía se anotan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa
[Versionado Semántico](https://semver.org/lang/es/). Cómo publicar una versión: ver
[docs/VERSIONES.md](docs/VERSIONES.md).

## [Sin publicar]

### Corregido

- **Celulares:** el botón Reservar del menú ya no se oculta en pantallas pequeñas (#73).

### Corregido

- **Celulares:** la barra de filtros del catálogo se ordena en dos columnas, las tablas del panel
  se deslizan de lado en vez de salirse de la pantalla y la página de Dotación ya no queda
  pegada a los bordes (#70).

### Agregado

- **Catálogo:** la portada muestra cada habitación (sección "Elige tu habitación") con su foto,
  número, piso y tarifa. Respeta los filtros de tipo, precio, huéspedes y fechas; con fechas solo
  aparecen las libres. El buscador de fechas y huéspedes ahora está sobre las habitaciones, junto a
  los filtros, y la portada tiene un botón "Ver habitaciones". Al reservar, la habitación elegida llega seleccionada (#68).

## [1.0.0] - 2026-12-16

Segunda entrega en curso (v0.2.0): disponibilidad, reservas, seguridad, versiones y Docker.



### Agregado

- **Disponibilidad (RF-02):** habitaciones libres por rango de fechas (`GET /availability`),
  calendario mensual de ocupación (`GET /availability/calendar`) y pantalla
  `/admin/disponibilidad` (#21, #40).
- **Reservas (RF-03):** `POST /reservations` con código único, total con recargo del 20 % en
  temporada alta (enero, junio, julio y diciembre) y validación de capacidad y fechas.
  Cancelación con `POST /reservations/:id/cancel`: sin cargo hasta 48 horas antes del check-in;
  después se cobra la primera noche (#22, #41).
- **Reservas dobles (RF-09):** la habitación se bloquea durante la reserva para que, si dos personas
  reservan a la vez, solo una lo consiga; incluye prueba e2e de concurrencia (#23, #42).
- Pantalla `/reservar`: resumen de la estadía con total estimado, selección de habitación libre,
  datos del huésped y confirmación con el código de reserva (#24).
- Registros (logs) del backend en formato JSON, una línea por evento, incluida cada petición HTTP
  con su método, ruta, código y duración. Con `LOG_FILE` también se guardan en un archivo y con
  `LOG_LEVEL` se elige el nivel. Las contraseñas y los tokens nunca se escriben (#30).
- Rutas para revisar el estado del sistema: `GET /health` (API y base de datos), `GET /version`
  (versión y commit que corren) y `GET /metrics` (métricas en formato Prometheus) (#29).
- Monitor de disponibilidad: cada 15 minutos revisa la API y la web publicadas y, si se caen, abre
  un issue con la etiqueta `caida` que se cierra solo cuando vuelven (#32).
- El pie de página muestra la versión y el commit publicados, con enlace al commit en GitHub (#31).
- Inicio de sesión del personal en `/login` con roles de administrador y recepcionista
  (`POST /auth/login`, `GET /auth/me`). La pantalla de disponibilidad y el calendario de ocupación
  (`GET /availability/calendar`) ahora exigen iniciar sesión como personal del hotel (#26).
- Panel del administrador en `/admin/panel` (`GET /dashboard`): ocupación de hoy y de los próximos
  7 días, llegadas y salidas del día, reservas activas, ingresos del mes frente al anterior,
  cancelaciones, estado de las habitaciones y últimas reservas (#28).
- **Versiones:** este registro de cambios, numeración semántica y publicación automática de cada
  versión en GitHub Releases (#25).

  - La app está publicada: la API en Render y la web en Vercel (#36).
  - Prueba rápida automática después de cada publicación: API, base de datos, web, rutas y CORS (#37).
  - Guía para volver a la versión anterior si una publicación sale mal (#38).

### Cambiado

- Solo el administrador puede entrar a `/admin/inventario` y crear, editar o borrar tipos de
  habitación y habitaciones (`POST`, `PATCH` y `DELETE` de `/room-types` y `/rooms`). Consultarlos
  sigue siendo público (#27).

## [0.1.0] - 2026-12-06

Primera entrega: catálogo, inventario, pruebas e integración continua.

### Agregado

- **Inventario (RF-04):** CRUD de tipos de habitación y de habitaciones, con estado operativo
  (disponible, ocupada, en limpieza, en mantenimiento). Una habitación en mantenimiento no se
  puede reservar (#4, #5, #8, #15).
- **Datos de ejemplo:** 3 tipos (Sencilla, Doble, Suite) y 15 habitaciones, con fotos y
  descripción (#9, #16, #19).
- **Catálogo (RF-01):** `GET /catalog` con filtros de fechas, huéspedes, tipo y precio (#10, #17).
- **Frontend:**
  - Portada con buscador, carrusel de fotos y tarjetas de habitaciones (#13, #20).
  - Páginas de catálogo e inventario (`/admin/inventario`) (#11, #18).
  - Paleta de colores "Costa Elegante" (#12, #19).
- **Infraestructura:**
  - Monorepo con NestJS + TypeORM y Angular; PostgreSQL con Docker Compose (#1, #2, #3).
  - Integración continua: lint, pruebas unitarias con cobertura de ramas mínima del 70 %, pruebas
    e2e con PostgreSQL y build del frontend (#7, #14).
- **Documentación:** guía de arranque y flujo de trabajo del equipo (#6).

### Corregido

- `GET /rooms` sin filtros respondía 500 (#15).
- Borrar un tipo con habitaciones asociadas ahora responde 409 en lugar de un error genérico (#15).

[Sin publicar]: https://github.com/JU4N3S14/Desarrollo_2/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/JU4N3S14/Desarrollo_2/releases/tag/v0.1.0

- **Recepción:** consulta de reservas (`GET /reservations`, `GET /reservations/:id`) y registro de
  llegada y salida (`POST /reservations/:id/check-in` y `/check-out`), solo para el personal (#34).
- Cambio de habitación durante la estadía (`POST /reservations/:id/room-change`): ajusta el total por
  las noches que faltan y guarda el historial (#34).

  - Cuenta de la estadía en JSON (`GET /reservations/:id/bill`) y en PDF
  (`GET /reservations/:id/bill/pdf`), con alojamiento, cambios de habitación y consumos del minibar.
  Es parcial hasta el check-out (#34).

  - Pantalla `/admin/recepcion`: llegadas, huéspedes en la casa y salidas del día, con check-in,
  check-out, cambio de habitación, consumos del minibar y descarga de la cuenta (#33, #34).

  - Docker: `docker compose up -d --build --wait` levanta la base de datos, la API y la web (#<n>).

  [Sin publicar]: https://github.com/JU4N3S14/Desarrollo_2/compare/v1.0.0...HEAD
  [1.0.0]: https://github.com/JU4N3S14/Desarrollo_2/compare/v0.1.0...v1.0.0

  ## Uso de inteligencia artificial

Usamos Claude (Anthropic) como apoyo para escribir y explicar parte del código, las pruebas y la
configuración de despliegue. El equipo integró, ejecutó y probó los cambios.