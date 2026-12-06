import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { apiErrorMessage } from '../../core/api-error';
import { InventoryService } from '../../core/inventory.service';
import {
  Room,
  ROOM_STATUS_LABELS,
  ROOM_STATUSES,
  RoomStatus,
  RoomType,
  RoomTypeInput,
} from '../../core/models';

/** Convierte "a, b ,c" en ['a', 'b', 'c']. */
export function splitList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Administración de tipos de habitación y habitaciones (RF-04). */
@Component({
  selector: 'app-inventory-page',
  imports: [ReactiveFormsModule, CurrencyPipe],
  templateUrl: './inventory.page.html',
  styleUrl: './inventory.page.scss',
  host: { class: 'container' },
})
export class InventoryPage {
  private readonly api = inject(InventoryService);

  protected readonly statuses = ROOM_STATUSES;
  protected readonly statusLabels = ROOM_STATUS_LABELS;

  protected readonly roomTypes = signal<RoomType[]>([]);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly message = signal<{ kind: 'ok' | 'error'; text: string } | null>(null);
  protected readonly editingTypeId = signal<number | null>(null);
  protected readonly editingRoomId = signal<number | null>(null);
  protected readonly statusFilter = signal<RoomStatus | ''>('');

  protected readonly filteredRooms = computed(() => {
    const status = this.statusFilter();
    return status ? this.rooms().filter((r) => r.status === status) : this.rooms();
  });

  protected readonly typeForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(80)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(300)],
    }),
    capacity: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    pricePerNight: new FormControl<number | null>(null, [Validators.required, Validators.min(1)]),
    amenities: new FormControl('', { nonNullable: true }),
    images: new FormControl('', { nonNullable: true }),
  });

  protected readonly roomForm = new FormGroup({
    number: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(10)],
    }),
    floor: new FormControl<number | null>(null, [Validators.required, Validators.min(0)]),
    roomTypeId: new FormControl<number | null>(null, Validators.required),
    status: new FormControl<RoomStatus>(RoomStatus.Available, { nonNullable: true }),
  });

  constructor() {
    this.reload();
  }

  protected reload(): void {
    this.api.listRoomTypes().subscribe({
      next: (types) => this.roomTypes.set(types),
      error: (err: unknown) => this.fail(err),
    });
    this.api.listRooms().subscribe({
      next: (rooms) => this.rooms.set(rooms),
      error: (err: unknown) => this.fail(err),
    });
  }

  // ---- Tipos de habitación ----

  protected editType(type: RoomType): void {
    this.editingTypeId.set(type.id);
    this.typeForm.setValue({
      name: type.name,
      description: type.description ?? '',
      capacity: type.capacity,
      pricePerNight: type.pricePerNight,
      amenities: type.amenities.join(', '),
      images: type.images.join(', '),
    });
  }

  protected cancelType(): void {
    this.editingTypeId.set(null);
    this.typeForm.reset();
  }

  protected saveType(): void {
    if (this.typeForm.invalid) {
      this.typeForm.markAllAsTouched();
      return;
    }
    const v = this.typeForm.getRawValue();
    const input: RoomTypeInput = {
      name: v.name.trim(),
      description: v.description.trim() || null,
      capacity: Number(v.capacity),
      pricePerNight: Number(v.pricePerNight),
      amenities: splitList(v.amenities),
      images: splitList(v.images),
    };
    const id = this.editingTypeId();
    const request = id ? this.api.updateRoomType(id, input) : this.api.createRoomType(input);
    this.run(request, id ? 'Tipo actualizado.' : 'Tipo creado.', () => this.cancelType());
  }

  protected deleteType(type: RoomType): void {
    if (!confirm(`¿Eliminar el tipo "${type.name}"?`)) return;
    this.run(this.api.deleteRoomType(type.id), 'Tipo eliminado.');
  }

  // ---- Habitaciones ----

  protected editRoom(room: Room): void {
    this.editingRoomId.set(room.id);
    this.roomForm.setValue({
      number: room.number,
      floor: room.floor,
      roomTypeId: room.roomTypeId,
      status: room.status,
    });
  }

  protected cancelRoom(): void {
    this.editingRoomId.set(null);
    this.roomForm.reset();
  }

  protected saveRoom(): void {
    if (this.roomForm.invalid) {
      this.roomForm.markAllAsTouched();
      return;
    }
    const v = this.roomForm.getRawValue();
    const input = {
      number: v.number.trim(),
      floor: Number(v.floor),
      roomTypeId: Number(v.roomTypeId),
      status: v.status,
    };
    const id = this.editingRoomId();
    const request = id ? this.api.updateRoom(id, input) : this.api.createRoom(input);
    this.run(request, id ? 'Habitación actualizada.' : 'Habitación creada.', () =>
      this.cancelRoom(),
    );
  }

  protected changeStatus(room: Room, status: string): void {
    this.run(
      this.api.updateRoomStatus(room.id, status as RoomStatus),
      `Habitación ${room.number}: ${this.statusLabels[status as RoomStatus]}.`,
    );
  }

  protected deleteRoom(room: Room): void {
    if (!confirm(`¿Eliminar la habitación ${room.number}?`)) return;
    this.run(this.api.deleteRoom(room.id), 'Habitación eliminada.');
  }

  protected setStatusFilter(value: string): void {
    this.statusFilter.set(value as RoomStatus | '');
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
