import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Reservation } from '../reservations/reservation.entity';
import { Room } from '../rooms/room.entity';
import { SupplyItem } from './supply-item.entity';

@Entity('minibar_consumptions')
@Index(['reservationId'])
@Check('CHK_minibar_consumptions_quantity', '"quantity" > 0')
export class MinibarConsumption {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'reservation_id' })
  reservationId: number;

  @ManyToOne(() => Reservation, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reservation_id' })
  reservation: Reservation;

  /** Habitación de la que se descontó el stock (puede cambiar durante la estadía). */
  @Column({ name: 'room_id' })
  roomId: number;

  @ManyToOne(() => Room, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  @Column({ name: 'item_id' })
  itemId: number;

  @ManyToOne(() => SupplyItem, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'item_id' })
  item: SupplyItem;

  @Column({ type: 'int' })
  quantity: number;

  /** Precio por unidad en COP al momento del consumo: no cambia si luego sube la tarifa. */
  @Column({ name: 'unit_price', type: 'int' })
  unitPrice: number;

  @CreateDateColumn({ name: 'consumed_at', type: 'timestamptz' })
  consumedAt: Date;
}
