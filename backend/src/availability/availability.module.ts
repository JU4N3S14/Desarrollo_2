
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ROOM_OCCUPANCY } from '../catalog/room-occupancy';
import { Room } from '../rooms/room.entity';
import { ReservationsModule } from '../reservations/reservations.module';
import { ReservationsService } from '../reservations/reservations.service';

import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Room]),
    ReservationsModule,
  ],
  controllers: [AvailabilityController],
  providers: [
    AvailabilityService,
    {
      provide: ROOM_OCCUPANCY,
      useExisting: ReservationsService,
    },
  ],
  exports: [ROOM_OCCUPANCY],
})
export class AvailabilityModule {}
