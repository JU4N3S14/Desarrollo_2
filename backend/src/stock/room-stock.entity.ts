import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Room } from '../rooms/room.entity';
import { SupplyItem } from './supply-item.entity';

@Entity('room_stock')
@Unique(['roomId', 'itemId'])
@Check('CHK_room_stock_quantity', '"quantity" >= 0')
@Check('CHK_room_stock_min_quantity', '"min_quantity" >= 0')
export class RoomStock {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'room_id' })
  roomId: number;

  @ManyToOne(() => Room, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'room_id' })
  room: Room;

  @Column({ name: 'item_id' })
  itemId: number;

  @ManyToOne(() => SupplyItem, { onDelete: 'RESTRICT', eager: true })
  @JoinColumn({ name: 'item_id' })
  item: SupplyItem;

  /** Unidades que hay ahora en la habitación. */
  @Column({ type: 'int', default: 0 })
  quantity: number;

  /** Por debajo o igual a este número se dispara la alerta de existencias bajas. */
  @Column({ name: 'min_quantity', type: 'int', default: 0 })
  minQuantity: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}