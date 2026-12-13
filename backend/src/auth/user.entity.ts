import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Role } from './role.enum';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  /** Se guarda en minúsculas para que el inicio de sesión no distinga mayúsculas. */
  @Column({ length: 160, unique: true })
  email: string;

  @Column({ length: 120 })
  name: string;

  /** Hash scrypt con su sal; nunca se envía al cliente. */
  @Column({ name: 'password_hash', length: 200, select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: Role, enumName: 'user_role' })
  role: Role;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
