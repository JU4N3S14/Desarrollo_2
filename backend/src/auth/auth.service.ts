import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, LoginResponse, TokenPayload } from './auth.types';
import { hashPassword, verifyPassword } from './password';
import { User } from './user.entity';

export const INVALID_CREDENTIALS = 'Correo o contraseña incorrectos';

/**
 * Hash que se compara cuando el correo no existe, para que la respuesta tarde
 * lo mismo y no delate qué correos están registrados.
 */
const DUMMY_HASH = hashPassword('usuario-inexistente');

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.users
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email: email.trim().toLowerCase() })
      .getOne();

    const valid = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const authUser = toAuthUser(user);
    const payload: TokenPayload = {
      sub: authUser.id,
      email: authUser.email,
      name: authUser.name,
      role: authUser.role,
    };
    return { accessToken: await this.jwt.signAsync(payload), user: authUser };
  }

  /** Devuelve el usuario vigente; falla si lo borraron después de emitir el token. */
  async me(id: number): Promise<AuthUser> {
    const user = await this.users.findOneBy({ id });
    if (!user) {
      throw new UnauthorizedException('La sesión ya no es válida');
    }
    return toAuthUser(user);
  }
}

export function toAuthUser(
  user: Pick<User, 'id' | 'email' | 'name' | 'role'>,
): AuthUser {
  return { id: user.id, email: user.email, name: user.name, role: user.role };
}
