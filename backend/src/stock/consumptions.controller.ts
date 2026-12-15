import {
  Body,
  Controller,
  Get,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { ConsumptionsService } from './consumptions.service';
import { CreateConsumptionDto } from './dto/create-consumption.dto';

@Controller('consumptions')
export class ConsumptionsController {
  constructor(private readonly service: ConsumptionsService) {}

  @Post()
  @Auth(...STAFF_ROLES)
  create(@Body() dto: CreateConsumptionDto) {
    return this.service.create(dto);
  }

  @Get()
  @Auth(...STAFF_ROLES)
  findByReservation(
    @Query('reservationId', ParseIntPipe) reservationId: number,
  ) {
    return this.service.findByReservation(reservationId);
  }
}