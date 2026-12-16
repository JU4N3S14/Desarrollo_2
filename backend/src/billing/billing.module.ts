import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { RoomChange } from '../reservations/room-change.entity';
import { StockModule } from '../stock/stock.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([RoomChange]),
    AuthModule,
    ReservationsModule,
    StockModule,
  ],
  controllers: [BillingController],
  providers: [BillingService],
})
export class BillingModule {}