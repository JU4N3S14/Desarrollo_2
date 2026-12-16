## Cómo levantar el proyecto en local

### Requisitos
- Git, Docker (en Windows, Docker Desktop) y Node 24 LTS.
- En Windows, usar **Git Bash** (viene con Git for Windows) para todos los comandos. (git bash es la terminal de git, El visual Studio la puede abrir)

### Todo con un solo comando
```bash
cp .env.example .env   # solo la primera vez
docker compose up -d --build --wait
```
Para apagarlo: `docker compose down`. Los datos se conservan.


### Pasos
```bash
git clone https://github.com/JU4N3S14/Desarrollo_2.git
cd Desarrollo_2
cp .env.example .env
docker compose up -d --wait db

cd backend
npm ci
npm run migration:run
npm run start:dev
```

Frontend (otra terminal):

```bash
cd frontend
npm ci
npm start
```

- API: http://localhost:3000
- Frontend: http://localhost:4200

### Estado del sistema

| Ruta           | Para qué sirve                                                                 |
| -------------- | ------------------------------------------------------------------------------ |
| `GET /health`  | Responde 200 si la API y la base de datos funcionan, y 503 si algo falla.       |
| `GET /version` | Versión, commit, entorno y hora de arranque de la API que está corriendo.       |
| `GET /metrics` | Métricas en formato Prometheus: memoria, tiempo encendida y peticiones por ruta. |

Un monitor revisa cada 15 minutos que la app publicada responda y avisa si se cae: ver
[docs/MONITOREO.md](docs/MONITOREO.md).

Cómo se publica la app y cómo volver a la versión anterior: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).

### Usuarios de prueba

La migración `CreateUsers` crea dos usuarios para entrar en http://localhost:4200/login:

| Rol           | Correo                     | Contraseña      | Puede entrar a      |
| ------------- | -------------------------- | --------------- | ------------------- |
| Administrador | `admin@hotelbahia.com`     | `Admin123*`     | Todas las pantallas |
| Recepcionista | `recepcion@hotelbahia.com` | `Recepcion123*` | Disponibilidad      |

Las contraseñas salen de `SEED_ADMIN_PASSWORD` y `SEED_RECEPTION_PASSWORD` en `.env`; cámbialas antes
de correr las migraciones en cualquier entorno que no sea tu computador.

### Notas por sistema
- **Linux**: con nvm, `nvm install 24 && nvm use 24`. Para Docker, agregar tu usuario al grupo `docker`.
- **Windows**: instalar Node 24 desde nodejs.org y activar WSL2 para Docker Desktop.


### link 
https://desarrollo-2-phi.vercel.app