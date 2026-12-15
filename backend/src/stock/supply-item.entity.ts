import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SupplyCategory } from './supply-category.enum';

@Entity('supply_items')
export class SupplyItem {
  @PrimaryGeneratedColumn()
  id: number;

  /** Nombre del artículo, p. ej. "Agua 500 ml" o "Toalla de baño". */
  @Column({ length: 80, unique: true })
  name: string;

  @Column({
    type: 'enum',
    enum: SupplyCategory,
    enumName: 'supply_category',
  })
  category: SupplyCategory;

  /** Precio por unidad. Solo aplica a los artículos del minibar. */
  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) =>
        value === null ? null : parseFloat(value),
    },
  })
  unitPrice: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}