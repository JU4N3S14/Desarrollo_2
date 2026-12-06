import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';
import { RoomStatus } from '../room-status.enum';

export class CreateRoomDto {
  @IsString()
  @Length(1, 10)
  number: string;

  @IsInt()
  @Min(0)
  floor: number;

  @IsInt()
  @Min(1)
  roomTypeId: number;

  @IsOptional()
  @IsEnum(RoomStatus)
  status?: RoomStatus;
}
