import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { BillingService } from './billing.service';

@Controller('reservations/:id/bill')
@Auth(...STAFF_ROLES)
export class BillingController {
  constructor(private readonly service: BillingService) {}

  /** GET /reservations/:id/bill: la cuenta en JSON (solo personal). */
  @Get()
  getBill(@Param('id', ParseIntPipe) id: number) {
    return this.service.getBill(id);
  }
}