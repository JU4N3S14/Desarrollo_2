import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard, extractBearer } from './auth.guard';
import { AuthenticatedRequest } from './auth.types';
import { Role } from './role.enum';

describe('extractBearer', () => {
  it('lee el token del encabezado Authorization', () => {
    expect(extractBearer('Bearer abc')).toBe('abc');
    expect(extractBearer('bearer abc')).toBe('abc');
  });

  it.each([undefined, '', 'Basic abc', 'Bearer'])(
    'devuelve null para %p',
    (header) => {
      expect(extractBearer(header)).toBeNull();
    },
  );
});

describe('AuthGuard', () => {
  const jwt = { verifyAsync: jest.fn() };
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new AuthGuard(
    jwt as unknown as JwtService,
    reflector as unknown as Reflector,
  );

  const payload = {
    sub: 2,
    email: 'recepcion@hotelbahia.com',
    name: 'Recepción',
    role: Role.RECEPTIONIST,
  };

  function contextWith(authorization?: string) {
    const request = { headers: { authorization } } as AuthenticatedRequest;
    const context = {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => undefined,
      getClass: () => undefined,
    } as unknown as ExecutionContext;
    return { context, request };
  }

  beforeEach(() => jest.resetAllMocks());

  it('rechaza la petición sin token', async () => {
    await expect(guard.canActivate(contextWith().context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza un token inválido o vencido', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('jwt expired'));
    await expect(
      guard.canActivate(contextWith('Bearer viejo').context),
    ).rejects.toThrow('La sesión expiró o no es válida');
  });

  it('deja pasar un token válido y agrega el usuario a la petición', async () => {
    jwt.verifyAsync.mockResolvedValue(payload);
    reflector.getAllAndOverride.mockReturnValue([]);
    const { context, request } = contextWith('Bearer bueno');

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 2,
      email: 'recepcion@hotelbahia.com',
      name: 'Recepción',
      role: Role.RECEPTIONIST,
    });
  });

  it('deja pasar si el rol del usuario está permitido', async () => {
    jwt.verifyAsync.mockResolvedValue(payload);
    reflector.getAllAndOverride.mockReturnValue([
      Role.ADMIN,
      Role.RECEPTIONIST,
    ]);
    await expect(
      guard.canActivate(contextWith('Bearer bueno').context),
    ).resolves.toBe(true);
  });

  it('responde 403 si el rol no está permitido', async () => {
    jwt.verifyAsync.mockResolvedValue(payload);
    reflector.getAllAndOverride.mockReturnValue([Role.ADMIN]);
    await expect(
      guard.canActivate(contextWith('Bearer bueno').context),
    ).rejects.toThrow(ForbiddenException);
  });
});
