
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';

import { CreateReservationDto } from './dto/create-reservation.dto';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(
    private readonly service: ReservationsService,
  ) {}

  /**
   * POST /reservations
   * Registra una nueva reserva.
   */
  @Post()
  create(@Body() dto: CreateReservationDto) {
    return this.service.create(dto);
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
}
