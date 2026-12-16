import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from 'class-validator';

export class ChangeRoomDto {
  /** Habitación a la que pasa el huésped. */
  @IsInt()
  @Min(1)
  roomId: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  reason: string;
}