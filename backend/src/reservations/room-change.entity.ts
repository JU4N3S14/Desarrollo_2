import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../auth/user.entity';
import { Room } from '../rooms/room.entity';
import { Reservation } from './reservation.entity';

/** Historial de cambios de habitación durante una estadía. */
@Entity('room_changes')
@Index(['reservationId'])
export class RoomChange {
  @PrimaryGeneratedColumn()
  id: number;
    @Column({ name: 'reservation_id' })
  reservationId: number;

  @ManyToOne(() => Reservation, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'reservation_id' })
  reservation: Reservation;  /** Habitación que deja el huésped. */
  @Column({ name: 'from_room_id' })
  fromRoomId: number;

  @ManyToOne(() => Room, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'from_room_id' })
  fromRoom: Room;

  /** Habitación a la que pasa. */
  @Column({ name: 'to_room_id' })
  toRoomId: number;

  @ManyToOne(() => Room, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'to_room_id' })
  toRoom: Room;

  /** Usuario del personal que registró el cambio. */
  @Column({ name: 'changed_by_id' })
  changedById: number;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'changed_by_id' })
  changedBy: User;
    @Column({ length: 200 })
  reason: string;

  /** Primera noche en la habitación nueva, YYYY-MM-DD. */
  @Column({ name: 'effective_date', type: 'date' })
  effectiveDate: string;

  /** Diferencia en COP por las noches restantes; negativa si la nueva es más barata. */
  @Column({ name: 'price_difference', type: 'int' })
  priceDifference: number;

  @CreateDateColumn({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}