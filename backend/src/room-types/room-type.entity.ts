import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('room_types')
export class RoomType {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 80, unique: true })
  name: string;

  /** Texto corto para el catálogo; opcional. */
  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'int' })
  capacity: number;

  @Column({
    name: 'price_per_night',
    type: 'numeric',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value),
    },
  })
  pricePerNight: number;

  @Column('text', { array: true, default: () => "'{}'" })
  amenities: string[];

  @Column('text', { array: true, default: () => "'{}'" })
  images: string[];
}
