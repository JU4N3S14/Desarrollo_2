import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { Role } from '../src/auth/role.enum';
import { DEFAULT_SEED_USERS } from '../src/auth/seed-users';

/** Inicia sesión con el usuario semilla del rol pedido y devuelve el encabezado listo. */
export async function authHeader(
  app: INestApplication<App>,
  role: Role,
): Promise<{ Authorization: string }> {
  const user = DEFAULT_SEED_USERS.find((u) => u.role === role)!;
  const res = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ email: user.email, password: user.password })
    .expect(200);
  return {
    Authorization: `Bearer ${(res.body as { accessToken: string }).accessToken}`,
  };
}
