import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { toIsoDate } from '../../core/dates';
import { downloadBlob } from '../../core/download';
import { Notice, ReservationStatus, StaffReservation } from '../../core/models';
import { ReservationsService } from '../../core/reservations.service';
import { StayPanel } from './stay-panel';

/** Recepción: llegadas, huéspedes en la casa y salidas del día. */
@Component({
  selector: 'app-reception-page',
  imports: [StayPanel],
  templateUrl: './reception.page.html',
  styleUrl: './reception.page.scss',
  host: { class: 'container' },
})
export class ReceptionPage {
  private readonly api = inject(ReservationsService);

  protected readonly today = toIsoDate(new Date());
  protected readonly message = signal<Notice | null>(null);
  protected readonly busy = signal(false);

  private readonly confirmed = signal<StaffReservation[]>([]);
  private readonly inProgress = signal<StaffReservation[]>([]);
  private readonly completed = signal<StaffReservation[]>([]);
  private readonly selectedId = signal<number | null>(null);

  /** Llegan hoy, o debían llegar antes y su estadía sigue vigente. */
  protected readonly arrivals = computed(() =>
    this.confirmed().filter((r) => r.checkIn <= this.today && r.checkOut > this.today),
  );

  /** Los que salen primero van arriba. */
  protected readonly guests = computed(() =>
    [...this.inProgress()].sort((a, b) => a.checkOut.localeCompare(b.checkOut)),
  );

  protected readonly departures = computed(() =>
    this.completed().filter(
      (r) => r.checkedOutAt && toIsoDate(new Date(r.checkedOutAt)) === this.today,
    ),
  );

  protected readonly selected = computed(() =>
    this.inProgress().find((r) => r.id === this.selectedId()),
  );

  constructor() {
    this.load();
  }

  protected select(id: number): void {
    this.message.set(null);
    this.selectedId.set(id);
  }

  protected close(): void {
    this.selectedId.set(null);
  }

  protected checkIn(reservation: StaffReservation): void {
    this.message.set(null);
    this.busy.set(true);
    this.api.checkIn(reservation.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.notify({
          kind: 'ok',
          text: `Check-in de ${reservation.guestName} en la habitación ${reservation.room.number}.`,
        });
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  protected downloadBill(reservation: StaffReservation): void {
    this.api.getBillPdf(reservation.id).subscribe({
      next: (pdf) => downloadBlob(pdf, `cuenta-${reservation.code}.pdf`),
      error: (err: unknown) => this.fail(err),
    });
  }

  /** Muestra el resultado de una operación y, si salió bien, recarga las listas. */
  protected notify(notice: Notice): void {
    this.message.set(notice);
    if (notice.kind === 'ok') this.load();
  }

  private load(): void {
    forkJoin({
      confirmed: this.api.listByStatus(ReservationStatus.Confirmed),
      inProgress: this.api.listByStatus(ReservationStatus.InProgress),
      completed: this.api.listByStatus(ReservationStatus.Completed),
    }).subscribe({
      next: (lists) => {
        this.confirmed.set(lists.confirmed);
        this.inProgress.set(lists.inProgress);
        this.completed.set(lists.completed);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private fail(err: unknown): void {
    this.message.set({ kind: 'error', text: apiErrorMessage(err) });
  }
}
