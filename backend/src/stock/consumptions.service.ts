import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Reservation } from '../reservations/reservation.entity';
import { ReservationStatus } from '../reservations/reservation-status.enum';
import { CreateConsumptionDto } from './dto/create-consumption.dto';
import { MinibarConsumption } from './minibar-consumption.entity';
import { RoomStock } from './room-stock.entity';
import { SupplyCategory } from './supply-category.enum';
import { SupplyItem } from './supply-item.entity';

@Injectable()
export class ConsumptionsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(MinibarConsumption)
    private readonly consumptions: Repository<MinibarConsumption>,
    @InjectRepository(Reservation)
    private readonly reservations: Repository<Reservation>,
  ) {}

  /** Registra un consumo: descuenta el stock y lo carga a la reserva, todo o nada. */
  create(dto: CreateConsumptionDto) {
    return this.dataSource.transaction(async (manager) => {
      const reservation = await manager.findOneBy(Reservation, {
        id: dto.reservationId,
      });
      if (!reservation) {
        throw new NotFoundException(
          `La reserva ${dto.reservationId} no existe`,
        );
      }
      if (reservation.status !== ReservationStatus.IN_PROGRESS) {
        throw new UnprocessableEntityException(
          'Solo se pueden cargar consumos a una estadía en curso',
        );
      }

      const item = await manager.findOneBy(SupplyItem, { id: dto.itemId });
      if (!item) {
        throw new NotFoundException(`El artículo ${dto.itemId} no existe`);
      }
      if (item.category !== SupplyCategory.MINIBAR || item.unitPrice === null) {
        throw new UnprocessableEntityException(
          'Solo los artículos del minibar se cargan a la cuenta',
        );
      }

      // Descuento atómico: solo si alcanza. Si dos consumos chocan, uno falla.
      const roomId = reservation.roomId;
      const result = await manager
        .createQueryBuilder()
        .update(RoomStock)
        .set({ quantity: () => 'quantity - :amount' })
        .where(
          'room_id = :roomId AND item_id = :itemId AND quantity >= :amount',
          { roomId, itemId: item.id, amount: dto.quantity },
        )
        .execute();

      if (!result.affected) {
        const current = await manager.findOneBy(RoomStock, {
          roomId,
          itemId: item.id,
        });
        if (!current) {
          throw new NotFoundException(
            'Esa habitación no tiene ese artículo en su dotación',
          );
        }
        throw new UnprocessableEntityException(
          `Existencias insuficientes: quedan ${current.quantity}`,
        );
      }

      const saved = await manager.save(
        manager.create(MinibarConsumption, {
          reservationId: reservation.id,
          roomId,
          itemId: item.id,
          quantity: dto.quantity,
          unitPrice: Math.round(item.unitPrice),
        }),
      );
      return { ...saved, item };
    });
  }

  async findByReservation(reservationId: number) {
    if (!(await this.reservations.existsBy({ id: reservationId }))) {
      throw new NotFoundException(`La reserva ${reservationId} no existe`);
    }
    return this.consumptions.find({
      where: { reservationId },
      order: { id: 'ASC' },
    });
  }

  /** Total en COP de lo consumido en una reserva. Lo usará la cuenta de recepción. */
  async totalByReservation(reservationId: number): Promise<number> {
    const row = await this.consumptions
      .createQueryBuilder('c')
      .select('COALESCE(SUM(c.quantity * c.unitPrice), 0)', 'total')
      .where('c.reservationId = :reservationId', { reservationId })
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }
}