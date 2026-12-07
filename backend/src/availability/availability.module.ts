import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  NoReservationsOccupancy,
  ROOM_OCCUPANCY,
} from '../catalog/room-occupancy';
import { Room } from '../rooms/room.entity';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [TypeOrmModule.forFeature([Room])],
  controllers: [AvailabilityController],
  providers: [
    AvailabilityService,
    // TODO(Reservas): reemplazar por la implementación basada en reservas.
    { provide: ROOM_OCCUPANCY, useClass: NoReservationsOccupancy },
  ],
  // El catálogo comparte este mismo proveedor, así Reservas lo cambia en un solo lugar.
  exports: [ROOM_OCCUPANCY],
})
export class AvailabilityModule {}
