import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AvailabilityModule } from '../availability/availability.module';
import { RoomType } from '../room-types/room-type.entity';
import { Room } from '../rooms/room.entity';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [TypeOrmModule.forFeature([RoomType, Room]), AvailabilityModule],
  controllers: [CatalogController],
  // ROOM_OCCUPANCY lo provee AvailabilityModule.
  providers: [CatalogService],
})
export class CatalogModule {}
