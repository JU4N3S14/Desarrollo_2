import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { apiErrorMessage } from '../../core/api-error';
import { DashboardService } from '../../core/dashboard.service';
import {
  DashboardSummary,
  DayOccupancy,
  RESERVATION_STATUS_LABELS,
  ROOM_STATUS_LABELS,
  ROOM_STATUSES,
} from '../../core/models';

/** Día corto en español, p. ej. "vie 11". */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-CO', { weekday: 'short', day: 'numeric' })
    .format(new Date(y, m - 1, d))
    .replace('.', '');
}

/** Variación porcentual entera frente al mes anterior; null si no hay con qué comparar. */
export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
}

/** Alto de la columna como porcentaje de la capacidad del hotel. */
export function barHeight(day: DayOccupancy): number {
  return day.total > 0 ? (day.occupied / day.total) * 100 : 0;
}

/** Panel del administrador: ocupación, reservas e ingresos del hotel. */
@Component({
  selector: 'app-dashboard-page',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  host: { class: 'container' },
})
export class DashboardPage {
  private readonly api = inject(DashboardService);

  protected readonly roomStatuses = ROOM_STATUSES;
  protected readonly roomStatusLabels = ROOM_STATUS_LABELS;
  protected readonly reservationStatusLabels = RESERVATION_STATUS_LABELS;
  protected readonly dayLabel = dayLabel;
  protected readonly barHeight = barHeight;

  protected readonly summary = signal<DashboardSummary | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly revenueChange = computed(() => {
    const revenue = this.summary()?.revenue;
    return revenue ? percentChange(revenue.month, revenue.previousMonth) : null;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.summary().subscribe({
      next: (summary) => {
        this.summary.set(summary);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected dayDescription(day: DayOccupancy): string {
    const rate = day.total > 0 ? Math.round((day.occupied / day.total) * 100) : 0;
    return `${dayLabel(day.date)}: ${day.occupied} de ${day.total} habitaciones (${rate} %)`;
  }
}
