import { Test } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { Role } from './role.enum';

describe('AuthController', () => {
  let controller: AuthController;
  const service = { login: jest.fn(), me: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = moduleRef.get(AuthController);
  });

  it('login delega con el correo y la contraseña', () => {
    service.login.mockReturnValue('sesion');
    expect(controller.login({ email: 'a@b.co', password: 'x' })).toBe('sesion');
    expect(service.login).toHaveBeenCalledWith('a@b.co', 'x');
  });

  it('me consulta el usuario de la sesión', () => {
    service.me.mockReturnValue('usuario');
    const user = { id: 7, email: 'a@b.co', name: 'Ana', role: Role.ADMIN };
    expect(controller.me(user)).toBe('usuario');
    expect(service.me).toHaveBeenCalledWith(7);
  });
});
