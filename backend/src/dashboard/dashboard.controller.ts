import { Controller, Get } from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { Role } from '../auth/role.enum';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  /** GET /dashboard: ocupación, reservas e ingresos del hotel, solo para el administrador. */
  @Get()
  @Auth(Role.ADMIN)
  summary() {
    return this.service.summary();
  }
}
