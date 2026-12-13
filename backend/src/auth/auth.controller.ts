import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Auth, CurrentUser } from './auth.decorators';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.types';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly service: AuthService) {}

  /** POST /auth/login: devuelve el token y los datos del usuario. */
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.service.login(dto.email, dto.password);
  }

  /** GET /auth/me: datos del usuario de la sesión actual. */
  @Get('me')
  @Auth()
  me(@CurrentUser() user: AuthUser) {
    return this.service.me(user.id);
  }
}
