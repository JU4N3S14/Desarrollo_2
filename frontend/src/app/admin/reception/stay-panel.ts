import { CurrencyPipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { forkJoin, map, Observable, of, Subscription } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { AvailabilityService } from '../../core/availability.service';
import { toIsoDate } from '../../core/dates';
import { downloadBlob } from '../../core/download';
import {
  Bill,
  FreeRoom,
  Notice,
  RoomStatus,
  RoomStock,
  StaffReservation,
  SupplyCategory,
} from '../../core/models';
import { ReservationsService } from '../../core/reservations.service';
import { StockService } from '../../core/stock.service';

/** Gestión de una estadía en curso: cuenta, minibar, cambio de habitación y check-out. */
@Component({
  selector: 'app-stay-panel',
  imports: [CurrencyPipe, ReactiveFormsModule],
  templateUrl: './stay-panel.html',
  styleUrl: './stay-panel.scss',
})
export class StayPanel {
  private readonly api = inject(ReservationsService);
  private readonly stockApi = inject(StockService);
  private readonly availability = inject(AvailabilityService);

  readonly reservation = input.required<StaffReservation>();
  readonly done = output<Notice>();
  readonly closed = output<void>();

  private readonly today = toIsoDate(new Date());

  protected readonly bill = signal<Bill | null>(null);
  protected readonly minibar = signal<RoomStock[]>([]);
  protected readonly freeRooms = signal<FreeRoom[]>([]);
  protected readonly busy = signal(false);

  /** El día de salida ya no quedan noches: solo corresponde el check-out. */
  protected readonly canChangeRoom = computed(() => this.reservation().checkOut > this.today);

  protected readonly consumptionForm = new FormGroup({
    itemId: new FormControl<number | null>(null, Validators.required),
    quantity: new FormControl<number | null>(1, [Validators.required, Validators.min(1)]),
  });

  protected readonly roomForm = new FormGroup({
    roomId: new FormControl<number | null>(null, Validators.required),
    reason: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)],
    }),
  });

  constructor() {
    // Vuelve a cargar cada vez que la página entrega otra reserva o la misma actualizada.
    effect((onCleanup) => {
      const reservation = this.reservation();
      const request = untracked(() => this.load(reservation));
      onCleanup(() => request.unsubscribe());
    });
  }

  protected addConsumption(): void {
    if (this.consumptionForm.invalid) {
      this.consumptionForm.markAllAsTouched();
      return;
    }
    const { itemId, quantity } = this.consumptionForm.getRawValue();
    this.run(
      this.stockApi.addConsumption(this.reservation().id, Number(itemId), Number(quantity)),
      'Consumo cargado a la cuenta.',
    );
  }

  protected changeRoom(): void {
    if (this.roomForm.invalid) {
      this.roomForm.markAllAsTouched();
      return;
    }
    const { roomId, reason } = this.roomForm.getRawValue();
    this.run(
      this.api.changeRoom(this.reservation().id, Number(roomId), reason.trim()),
      'Cambio de habitación registrado.',
    );
  }

  protected checkOut(): void {
    const { id, guestName } = this.reservation();
    if (!confirm(`¿Registrar la salida de ${guestName}? No se puede deshacer.`)) return;
    this.run(
      this.api.checkOut(id),
      `Check-out de ${guestName}. La cuenta final está en "Salidas de hoy".`,
    );
  }

  protected downloadBill(): void {
    const { id, code } = this.reservation();
    this.api.getBillPdf(id).subscribe({
      next: (pdf) => downloadBlob(pdf, `cuenta-${code}.pdf`),
      error: (err: unknown) => this.fail(err),
    });
  }

  private load(reservation: StaffReservation): Subscription {
    this.bill.set(null);
    this.consumptionForm.reset({ itemId: null, quantity: 1 });
    this.roomForm.reset({ roomId: null, reason: '' });

    return forkJoin({
      bill: this.api.getBill(reservation.id),
      stock: this.stockApi.listRoomStock(reservation.roomId),
      rooms: this.findFreeRooms(reservation),
    }).subscribe({
      next: ({ bill, stock, rooms }) => {
        this.bill.set(bill);
        this.minibar.set(
          stock.filter((s) => s.item.category === SupplyCategory.Minibar && s.quantity > 0),
        );
        this.freeRooms.set(rooms);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  /** Habitaciones listas y sin reservas desde hoy hasta la salida del huésped. */
  private findFreeRooms({ checkOut, guests }: StaffReservation): Observable<FreeRoom[]> {
    if (!this.canChangeRoom()) return of([]);
    return this.availability
      .findFree({ checkIn: this.today, checkOut, guests })
      .pipe(map(({ rooms }) => rooms.filter((r) => r.status === RoomStatus.Available)));
  }

  /** Ejecuta una operación y le avisa el resultado a la página. */
  private run(request: Observable<unknown>, okText: string): void {
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.done.emit({ kind: 'ok', text: okText });
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.fail(err);
      },
    });
  }

  private fail(err: unknown): void {
    this.done.emit({ kind: 'error', text: apiErrorMessage(err) });
  }
}
