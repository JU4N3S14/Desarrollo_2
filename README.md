## Cómo levantar el proyecto en local

### Requisitos
- Git, Docker (en Windows, Docker Desktop) y Node 24 LTS.
- En Windows, usar **Git Bash** (viene con Git for Windows) para todos los comandos. (git bash es la terminal de git, El visual Studio la puede abrir)

### Pasos
```bash
git clone https://github.com/JU4N3S14/Desarrollo_2.git
cd Desarrollo_2
cp .env.example .env
docker compose up -d --wait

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
