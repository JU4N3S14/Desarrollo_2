import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, RouterLink } from '@angular/router';
import { apiErrorMessage } from '../core/api-error';
import { AvailabilityService } from '../core/availability.service';
import { isIsoDate, toIsoDate } from '../core/dates';
import { FreeRoom, Reservation } from '../core/models';
import { countNights, estimateTotal, hasHighSeasonNights } from '../core/pricing';
import { ReservationsService } from '../core/reservations.service';

/** Datos de la búsqueda con los que se llega desde el catálogo. */
export interface ReservationSearch {
  roomTypeId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  /** Habitación que el cliente eligió en el catálogo (opcional). */
  roomId?: number;
}

export const INVALID_SEARCH =
  'Los datos de la búsqueda no son válidos. Vuelve a las habitaciones y elige fechas y huéspedes.';

/**
 * Lee los parámetros de /reservar?roomTypeId=&checkIn=&checkOut=&guests=.
 * Devuelve la búsqueda o un mensaje de error. Si no se envían huéspedes, se asume 1.
 */
export function parseReservationQuery(params: ParamMap, today: string): ReservationSearch | string {
  const roomTypeId = Number(params.get('roomTypeId'));
  const checkIn = params.get('checkIn') ?? '';
  const checkOut = params.get('checkOut') ?? '';
  const rawGuests = params.get('guests');
  const guests = rawGuests ? Number(rawGuests) : 1;

  if (
    !Number.isInteger(roomTypeId) ||
    roomTypeId < 1 ||
    !isIsoDate(checkIn) ||
    !isIsoDate(checkOut) ||
    !Number.isInteger(guests) ||
    guests < 1
  ) {
    return INVALID_SEARCH;
  }
  if (checkIn < today) {
    return 'La fecha de llegada ya pasó. Vuelve a las habitaciones y elige nuevas fechas.';
  }
  if (checkOut <= checkIn) {
    return 'La fecha de salida debe ser posterior a la de llegada.';
  }
  const rawRoomId = params.get('roomId');
  const roomId = rawRoomId ? Number(rawRoomId) : undefined;
  if (roomId !== undefined && (!Number.isInteger(roomId) || roomId < 1)) return INVALID_SEARCH;
  return roomId
    ? { roomTypeId, checkIn, checkOut, guests, roomId }
    : { roomTypeId, checkIn, checkOut, guests };
}

/** Correo con usuario, dominio y extensión (como lo exige el backend). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Pantalla de reserva (RF-03): muestra el resumen de la búsqueda, deja elegir
 * una habitación libre del tipo escogido y registra los datos del huésped.
 */
@Component({
  selector: 'app-reservation-page',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, DatePipe],
  templateUrl: './reservation.page.html',
  styleUrl: './reservation.page.scss',
  host: { class: 'container' },
})
export class ReservationPage {
  private readonly availability = inject(AvailabilityService);
  private readonly reservations = inject(ReservationsService);

  protected readonly search: ReservationSearch | null;
  protected readonly rooms = signal<FreeRoom[]>([]);
  protected readonly loading = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly reservation = signal<Reservation | null>(null);

  /** Tipo pedido; se conserva aunque luego se agoten las habitaciones libres. */
  protected readonly roomType = signal<FreeRoom['roomType'] | null>(null);

  protected readonly nights = computed(() =>
    this.search ? countNights(this.search.checkIn, this.search.checkOut) : 0,
  );

  protected readonly estimatedTotal = computed(() => {
    const type = this.roomType();
    return type && this.search
      ? estimateTotal(type.pricePerNight, this.search.checkIn, this.search.checkOut)
      : null;
  });

  protected readonly highSeason = computed(
    () => !!this.search && hasHighSeasonNights(this.search.checkIn, this.search.checkOut),
  );

  /** Habitación de la reserva confirmada. */
  protected readonly bookedRoom = computed(() =>
    this.rooms().find((room) => room.id === this.reservation()?.roomId),
  );

  protected readonly form = new FormGroup({
    roomId: new FormControl<number | null>(null, Validators.required),
    guestName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)],
    }),
    guestEmail: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(EMAIL_PATTERN),
        Validators.maxLength(160),
      ],
    }),
  });

  constructor() {
    const parsed = parseReservationQuery(
      inject(ActivatedRoute).snapshot.queryParamMap,
      toIsoDate(new Date()),
    );
    if (typeof parsed === 'string') {
      this.search = null;
      this.error.set(parsed);
    } else {
      this.search = parsed;
      this.loadRooms();
    }
  }

  protected submit(): void {
    const search = this.search;
    if (!search || this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);
    this.reservations
      .create({
        roomId: Number(v.roomId),
        checkIn: search.checkIn,
        checkOut: search.checkOut,
        guests: search.guests,
        guestName: v.guestName.trim(),
        guestEmail: v.guestEmail.trim(),
      })
      .subscribe({
        next: (reservation) => {
          this.reservation.set(reservation);
          this.submitting.set(false);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          if (err instanceof HttpErrorResponse && err.status === 409) {
            // Otra persona la reservó primero: se actualiza la lista de libres.
            this.loadRooms(
              'Esa habitación se acaba de reservar. Elige otra de la lista actualizada.',
            );
          } else {
            this.error.set(apiErrorMessage(err));
          }
        },
      });
  }

  /** Consulta las habitaciones libres; `notice` se muestra si todavía quedan. */
  private loadRooms(notice?: string): void {
    const search = this.search!;
    this.loading.set(true);
    this.error.set(null);
    this.availability.findFree(search).subscribe({
      next: ({ rooms }) => {
        this.rooms.set(rooms);
        if (rooms[0]) this.roomType.set(rooms[0].roomType);
        this.loading.set(false);
        const selected = this.form.controls.roomId.value ?? search.roomId;
        const chosenIsFree = rooms.some((room) => room.id === selected);
        if (!chosenIsFree) {
          this.form.controls.roomId.setValue(rooms[0]?.id ?? null);
        } else {
          this.form.controls.roomId.setValue(selected ?? null);
        }
        const lostChoice = search.roomId !== undefined && !chosenIsFree && rooms.length > 0;
        this.error.set(
          rooms.length === 0
            ? 'Ya no quedan habitaciones de este tipo para esas fechas y huéspedes.'
            : (notice ??
                (lostChoice
                  ? 'La habitación que elegiste ya no está libre en esas fechas. Elige otra de la lista.'
                  : null)),
        );
      },
      error: (err: unknown) => {
        this.rooms.set([]);
        this.loading.set(false);
        this.error.set(apiErrorMessage(err));
      },
    });
  }
}
