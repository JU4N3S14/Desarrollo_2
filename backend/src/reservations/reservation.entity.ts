import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Room } from '../rooms/room.entity';
import { ReservationStatus } from './reservation-status.enum';

@Entity('reservations')
@Index(['roomId', 'checkIn', 'checkOut'])
export class Reservation {
  @PrimaryGeneratedColumn()
  id: number;

  /** Código visible para el huésped, p. ej. "HB-7K3M9QXA". */
  @Column({ length: 12, unique: true })
  code: string;

  @Column({ name: 'room_id' })
  roomId: number;

  @ManyToOne(() => Room, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  /** Día de llegada, YYYY-MM-DD. */
  @Column({ name: 'check_in', type: 'date' })
  checkIn: string;

  /** Día de salida, YYYY-MM-DD: esa noche la habitación queda libre. */
  @Column({ name: 'check_out', type: 'date' })
  checkOut: string;

  @Column({ type: 'int' })
  guests: number;

  @Column({ name: 'guest_name', length: 120 })
  guestName: string;

  @Column({ name: 'guest_email', length: 160 })
  guestEmail: string;

  @Column({
    type: 'enum',
    enum: ReservationStatus,
    enumName: 'reservation_status',
    default: ReservationStatus.CONFIRMED,
  })
  status: ReservationStatus;

  /** Total en COP: noches × tarifa, con recargo de temporada alta. */
  @Column({ type: 'int' })
  total: number;

  /** Cargo por cancelación tardía en COP (0 si fue sin cargo o no se canceló). */
  @Column({ name: 'cancellation_fee', type: 'int', default: 0 })
  cancellationFee: number;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

    /** Hora real de llegada (check-in) y de salida (check-out). */
  @Column({ name: 'checked_in_at', type: 'timestamptz', nullable: true })
  checkedInAt: Date | null;

  @Column({ name: 'checked_out_at', type: 'timestamptz', nullable: true })
  checkedOutAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
