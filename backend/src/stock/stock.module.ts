import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Room } from '../rooms/room.entity';
import { RoomStock } from './room-stock.entity';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { SupplyItem } from './supply-item.entity';
import { SupplyItemsController } from './supply-items.controller';

@Module({
  imports: [TypeOrmModule.forFeature([SupplyItem, RoomStock, Room]), AuthModule],
  controllers: [StockController, SupplyItemsController],
  providers: [StockService],
})
export class StockModule {}