import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { InventoryService } from '../../core/inventory.service';
import { Room, RoomStock, StockAlert, SUPPLY_CATEGORY_LABELS, SupplyItem } from '../../core/models';
import { StockService } from '../../core/stock.service';

/** Dotación por habitación, minibar y alertas de existencias bajas (RF-05). */
@Component({
  selector: 'app-stock-page',
  imports: [ReactiveFormsModule],
  templateUrl: './stock.page.html',
  styleUrl: './stock.page.scss',
  host: { class: 'container' },
})
export class StockPage {
  private readonly api = inject(StockService);
  private readonly inventory = inject(InventoryService);

  protected readonly categoryLabels = SUPPLY_CATEGORY_LABELS;

  protected readonly rooms = signal<Room[]>([]);
  protected readonly items = signal<SupplyItem[]>([]);
  protected readonly alerts = signal<StockAlert[]>([]);
  protected readonly stock = signal<RoomStock[]>([]);
  protected readonly selectedRoomId = signal<number | null>(null);
  protected readonly message = signal<{ kind: 'ok' | 'error'; text: string } | null>(null);

  protected readonly stockForm = new FormGroup({
    itemId: new FormControl<number | null>(null, Validators.required),
    quantity: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    minQuantity: new FormControl<number | null>(0, [Validators.required, Validators.min(0)]),
  });

  constructor() {
    this.inventory.listRooms().subscribe({
      next: (rooms) => this.rooms.set(rooms),
      error: (err: unknown) => this.fail(err),
    });
    this.api.listItems().subscribe({
      next: (items) => this.items.set(items),
      error: (err: unknown) => this.fail(err),
    });
    this.loadAlerts();
  }

  protected selectRoom(value: string): void {
    const id = value ? Number(value) : null;
    this.selectedRoomId.set(id);
    this.cancelEdit();
    this.stock.set([]);
    if (id) this.loadStock(id);
  }

  /** Una existencia está baja cuando queda igual o menos que el mínimo. */
  protected isLow(row: RoomStock): boolean {
    return row.quantity <= row.minQuantity;
  }

  protected editStock(row: RoomStock): void {
    this.stockForm.setValue({
      itemId: row.itemId,
      quantity: row.quantity,
      minQuantity: row.minQuantity,
    });
  }

  protected cancelEdit(): void {
    this.stockForm.reset({ itemId: null, quantity: null, minQuantity: 0 });
  }

  protected saveStock(): void {
    const roomId = this.selectedRoomId();
    if (!roomId) return;
    if (this.stockForm.invalid) {
      this.stockForm.markAllAsTouched();
      return;
    }
    const v = this.stockForm.getRawValue();
    this.run(
      this.api.setRoomStock(roomId, Number(v.itemId), {
        quantity: Number(v.quantity),
        minQuantity: Number(v.minQuantity),
      }),
      'Existencia guardada.',
      () => this.cancelEdit(),
    );
  }

  protected restock(row: RoomStock, value: string): void {
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount < 1) {
      this.message.set({ kind: 'error', text: 'Indica una cantidad entera mayor que cero.' });
      return;
    }
    this.run(
      this.api.restock(row.roomId, row.itemId, amount),
      `${row.item.name}: se agregaron ${amount}.`,
    );
  }

  private loadStock(roomId: number): void {
    this.api.listRoomStock(roomId).subscribe({
      next: (rows) => this.stock.set(rows),
      error: (err: unknown) => this.fail(err),
    });
  }

  private loadAlerts(): void {
    this.api.listAlerts().subscribe({
      next: (alerts) => this.alerts.set(alerts),
      error: (err: unknown) => this.fail(err),
    });
  }

  private reload(): void {
    const roomId = this.selectedRoomId();
    if (roomId) this.loadStock(roomId);
    this.loadAlerts();
  }

  /** Ejecuta una operación, muestra el resultado y recarga las listas. */
  private run(request: Observable<unknown>, okText: string, onOk?: () => void): void {
    this.message.set(null);
    request.subscribe({
      next: () => {
        this.message.set({ kind: 'ok', text: okText });
        onOk?.();
        this.reload();
      },
      error: (err: unknown) => {
        this.fail(err);
        this.reload();
      },
    });
  }

  private fail(err: unknown): void {
    this.message.set({ kind: 'error', text: apiErrorMessage(err) });
  }
}
