import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';

import { Auth } from '../auth/auth.decorators';
import { STAFF_ROLES } from '../auth/role.enum';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { QueryReservationsDto } from './dto/query-reservations.dto';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly service: ReservationsService) {}

  /**
   * POST /reservations
   * Registra una nueva reserva.
   */
  @Post()
  create(@Body() dto: CreateReservationDto) {
    return this.service.create(dto);
  }

  /**
   * GET /reservations
   * Lista las reservas para recepción (solo personal).
   */
  @Get()
  @Auth(...STAFF_ROLES)
  findAll(@Query() query: QueryReservationsDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  @Auth(...STAFF_ROLES)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  /**
   * POST /reservations/:id/cancel
   * Cancela una reserva existente.
   */
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@Param('id', ParseIntPipe) id: number) {
    return this.service.cancel(id);
  }

  @Post(':id/check-in')
  @Auth(...STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  checkIn(@Param('id', ParseIntPipe) id: number) {
    return this.service.checkIn(id);
  }

  @Post(':id/check-out')
  @Auth(...STAFF_ROLES)
  @HttpCode(HttpStatus.OK)
  checkOut(@Param('id', ParseIntPipe) id: number) {
    return this.service.checkOut(id);
  }
}