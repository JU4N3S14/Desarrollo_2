
import {
  IsDateString,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateReservationDto {
  @IsInt()
  @Min(1)
  roomId: number;

  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  checkIn: string;

  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  checkOut: string;

  @IsInt()
  @Min(1)
  guests: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  guestName: string;

  @IsEmail()
  @MaxLength(160)
  guestEmail: string;
}
