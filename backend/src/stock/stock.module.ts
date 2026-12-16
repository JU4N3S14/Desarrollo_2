import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Reservation } from '../reservations/reservation.entity';
import { Room } from '../rooms/room.entity';
import { ConsumptionsController } from './consumptions.controller';
import { ConsumptionsService } from './consumptions.service';
import { MinibarConsumption } from './minibar-consumption.entity';
import { RoomStock } from './room-stock.entity';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { SupplyItem } from './supply-item.entity';
import { SupplyItemsController } from './supply-items.controller';


@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplyItem,
      RoomStock,
      Room,
      MinibarConsumption,
      Reservation,
    ]),
    AuthModule,
  ],
  controllers: [StockController, SupplyItemsController, ConsumptionsController],
  providers: [StockService, ConsumptionsService],
  exports: [ConsumptionsService],
})
export class StockModule {}