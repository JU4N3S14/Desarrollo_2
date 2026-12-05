import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from '../rooms/room.entity';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { NoReservationsOccupancy, ROOM_OCCUPANCY } from './room-occupancy';

@Module({
  imports: [TypeOrmModule.forFeature([RoomType, Room])],
  controllers: [CatalogController],
  providers: [
    CatalogService,
    // TODO(Reservas): reemplazar por la implementación basada en reservas.
    { provide: ROOM_OCCUPANCY, useClass: NoReservationsOccupancy },
  ],
})
export class CatalogModule {}
