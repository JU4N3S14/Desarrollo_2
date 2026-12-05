import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RoomType } from '../room-types/room-type.entity';
import { RoomStatus } from './room-status.enum';

@Entity('rooms')
export class Room {
  @PrimaryGeneratedColumn()
  id: number;

  /** Número visible de la habitación, p. ej. "101". */
  @Column({ length: 10, unique: true })
  number: string;

  @Column({ type: 'int' })
  floor: number;

  @Column({
    type: 'enum',
    enum: RoomStatus,
    enumName: 'room_status',
    default: RoomStatus.AVAILABLE,
  })
  status: RoomStatus;

  @Column({ name: 'room_type_id' })
  roomTypeId: number;

  @ManyToOne(() => RoomType, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'room_type_id' })
  roomType: RoomType;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
