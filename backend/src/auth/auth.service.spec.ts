import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { AuthService, INVALID_CREDENTIALS, toAuthUser } from './auth.service';
import { hashPassword } from './password';
import { Role } from './role.enum';
import { User } from './user.entity';

describe('AuthService', () => {
  const admin: User = {
    id: 1,
    email: 'admin@hotelbahia.com',
    name: 'Administrador',
    passwordHash: hashPassword('Admin123*'),
    role: Role.ADMIN,
    createdAt: new Date(),
  };

  const query = {
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getOne: jest.fn(),
  };
  const users = {
    createQueryBuilder: jest.fn(() => query),
    findOneBy: jest.fn(),
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('token-firmado') };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      users as unknown as Repository<User>,
      jwt as unknown as JwtService,
    );
  });

  it('inicia sesión con el correo sin importar mayúsculas ni espacios', async () => {
    query.getOne.mockResolvedValue(admin);

    const result = await service.login('  Admin@HotelBahia.com ', 'Admin123*');

    expect(query.where).toHaveBeenCalledWith('user.email = :email', {
      email: 'admin@hotelbahia.com',
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 1,
      email: 'admin@hotelbahia.com',
      name: 'Administrador',
      role: Role.ADMIN,
    });
    expect(result).toEqual({
      accessToken: 'token-firmado',
      user: {
        id: 1,
        email: 'admin@hotelbahia.com',
        name: 'Administrador',
        role: Role.ADMIN,
      },
    });
  });

  it('rechaza una contraseña incorrecta', async () => {
    query.getOne.mockResolvedValue(admin);
    await expect(service.login(admin.email, 'otra')).rejects.toThrow(
      new UnauthorizedException(INVALID_CREDENTIALS),
    );
    expect(jwt.signAsync).not.toHaveBeenCalled();
  });

  it('rechaza un correo que no existe con el mismo mensaje', async () => {
    query.getOne.mockResolvedValue(null);
    await expect(
      service.login('nadie@hotelbahia.com', 'Admin123*'),
    ).rejects.toThrow(INVALID_CREDENTIALS);
  });

  it('me devuelve el usuario sin la contraseña', async () => {
    users.findOneBy.mockResolvedValue(admin);
    await expect(service.me(1)).resolves.toEqual(toAuthUser(admin));
  });

  it('me falla si el usuario ya no existe', async () => {
    users.findOneBy.mockResolvedValue(null);
    await expect(service.me(99)).rejects.toThrow(UnauthorizedException);
  });
});
