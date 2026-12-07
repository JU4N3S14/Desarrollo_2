import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { apiErrorMessage } from '../../core/api-error';
import { AvailabilityService } from '../../core/availability.service';
import { addDays, shiftMonth, toIsoDate, toIsoMonth } from '../../core/dates';
import {
  CalendarRoom,
  FreeRoomsResult,
  OccupancyCalendar,
  ROOM_STATUS_LABELS,
  RoomStatus,
} from '../../core/models';

/** Etiqueta del mes en español, p. ej. "diciembre de 2026". */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(
    new Date(y, m - 1, 1),
  );
}

/**
 * Disponibilidad (RF-02): búsqueda de habitaciones libres por rango de fechas
 * y calendario mensual de ocupación para recepción.
 */
@Component({
  selector: 'app-availability-page',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './availability.page.html',
  styleUrl: './availability.page.scss',
  host: { class: 'container' },
})
export class AvailabilityPage {
  private readonly api = inject(AvailabilityService);

  protected readonly today = toIsoDate(new Date());
  protected readonly statusLabels = ROOM_STATUS_LABELS;
  protected readonly Maintenance = RoomStatus.Maintenance;

  protected readonly month = signal(toIsoMonth(new Date()));
  protected readonly calendar = signal<OccupancyCalendar | null>(null);
  protected readonly calendarLoading = signal(false);
  protected readonly calendarError = signal<string | null>(null);

  protected readonly free = signal<FreeRoomsResult | null>(null);
  protected readonly freeLoading = signal(false);
  protected readonly freeError = signal<string | null>(null);

  protected readonly monthTitle = computed(() => monthLabel(this.month()));

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl<number | null>(null),
  });

  constructor() {
    this.loadCalendar();
  }

  /** Fecha mínima de salida: un día después de la llegada (o de hoy). */
  protected minCheckOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  protected searchFree(): void {
    const { checkIn, checkOut, guests } = this.form.getRawValue();
    if (!checkIn || !checkOut) {
      this.free.set(null);
      this.freeError.set('Elige la fecha de llegada y la de salida.');
      return;
    }
    this.freeLoading.set(true);
    this.freeError.set(null);
    this.api.findFree({ checkIn, checkOut, ...(guests ? { guests } : {}) }).subscribe({
      next: (result) => {
        this.free.set(result);
        this.freeLoading.set(false);
      },
      error: (err: unknown) => {
        this.free.set(null);
        this.freeError.set(apiErrorMessage(err));
        this.freeLoading.set(false);
      },
    });
  }

  protected shift(delta: number): void {
    this.month.set(shiftMonth(this.month(), delta));
    this.loadCalendar();
  }

  protected goToToday(): void {
    this.month.set(toIsoMonth(new Date()));
    this.loadCalendar();
  }

  protected isBusy(room: CalendarRoom, day: string): boolean {
    return room.occupiedDays.includes(day);
  }

  protected dayNumber(day: string): number {
    return Number(day.slice(8));
  }

  private loadCalendar(): void {
    this.calendarLoading.set(true);
    this.calendarError.set(null);
    this.api.calendar(this.month()).subscribe({
      next: (calendar) => {
        this.calendar.set(calendar);
        this.calendarLoading.set(false);
      },
      error: (err: unknown) => {
        this.calendar.set(null);
        this.calendarError.set(apiErrorMessage(err));
        this.calendarLoading.set(false);
      },
    });
  }
}
