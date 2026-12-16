import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../core/api-error';
import { CatalogService } from '../core/catalog.service';
import { AvailabilityService } from '../core/availability.service';
import { addDays, toIsoDate } from '../core/dates';
import { InventoryService } from '../core/inventory.service';
import { CatalogFilters, CatalogItem, Room, RoomStatus, RoomType } from '../core/models';
import { AmenityIcon } from '../shared/amenity-icon/amenity-icon';
import { WaveCarousel } from '../shared/wave-carousel/wave-carousel';

export interface Badge {
  text: string;
  tone: 'sand' | 'ocean';
}

/** Habitación concreta lista para mostrar: con su foto y su tarifa. */
export interface RoomCard {
  room: Room;
  image: string;
}

/**
 * Elige la foto de cada habitación. Los tipos tienen pocas fotos, así que se
 * van rotando entre las habitaciones del mismo tipo para que no se vean todas iguales.
 */
export function pickRoomImages(rooms: Room[]): RoomCard[] {
  const seen = new Map<number, number>();
  return rooms.map((room) => {
    const index = seen.get(room.roomTypeId) ?? 0;
    seen.set(room.roomTypeId, index + 1);
    const images = room.roomType.images;
    return {
      room,
      image: images.length ? images[index % images.length] : '/images/rooms/doble.svg',
    };
  });
}

/**
 * Portada pública (RF-01): presentación del hotel con buscador, carrusel de
 * fotos y catálogo de tipos de habitación con filtros.
 */
@Component({
  selector: 'app-catalog-page',
  imports: [ReactiveFormsModule, CurrencyPipe, RouterLink, WaveCarousel, AmenityIcon],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.scss',
})
export class CatalogPage {
  private readonly catalog = inject(CatalogService);
  private readonly inventory = inject(InventoryService);
  private readonly availability = inject(AvailabilityService);

  protected readonly today = toIsoDate(new Date());
  protected readonly roomTypes = signal<RoomType[]>([]);
  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Las habitaciones del hotel, ordenadas por número. */
  private readonly allRooms = signal<Room[]>([]);
  /** Filtros de la última búsqueda; las habitaciones se filtran con ellos. */
  private readonly applied = signal<CatalogFilters>({});
  /** Habitaciones libres en las fechas buscadas, o null si no se pidieron fechas. */
  private readonly freeRoomIds = signal<Set<number> | null>(null);

  /** Si la última búsqueda incluyó fechas. */
  protected readonly hasDates = computed(
    () => !!this.applied().checkIn && !!this.applied().checkOut,
  );

  /** Habitaciones que cumplen los filtros (y están libres si se pidieron fechas). */
  protected readonly roomCards = computed<RoomCard[]>(() => {
    const f = this.applied();
    const free = this.freeRoomIds();
    const rooms = this.allRooms().filter(({ id, status, roomType }) => {
      if (status === RoomStatus.Maintenance) return false;
      if (free && !free.has(id)) return false;
      if (f.roomTypeId && roomType.id !== f.roomTypeId) return false;
      if (f.guests && roomType.capacity < f.guests) return false;
      if (f.minPrice !== undefined && roomType.pricePerNight < f.minPrice) return false;
      if (f.maxPrice !== undefined && roomType.pricePerNight > f.maxPrice) return false;
      return true;
    });
    return pickRoomImages(rooms);
  });

  /** Todas las fotos de todos los tipos, para el carrusel. */
  protected readonly featured = computed(() =>
    this.roomTypes().flatMap((type) =>
      type.images.map((image) => ({ id: type.id, title: type.name, image })),
    ),
  );

  /** Insignias a partir de datos reales: el tipo más económico y el más caro. */
  protected readonly badges = computed(() => {
    const badges = new Map<number, Badge>();
    const types = this.roomTypes();
    if (types.length < 2) return badges;
    const byPrice = [...types].sort((a, b) => a.pricePerNight - b.pricePerNight);
    badges.set(byPrice[0].id, { text: 'Mejor precio', tone: 'sand' });
    badges.set(byPrice[byPrice.length - 1].id, { text: 'Lujo', tone: 'ocean' });
    return badges;
  });

  protected readonly form = new FormGroup({
    checkIn: new FormControl('', { nonNullable: true }),
    checkOut: new FormControl('', { nonNullable: true }),
    guests: new FormControl<number | null>(null),
    roomTypeId: new FormControl<number | null>(null),
    minPrice: new FormControl<number | null>(null),
    maxPrice: new FormControl<number | null>(null),
  });

  constructor() {
    this.inventory.listRoomTypes().subscribe({
      next: (types) => this.roomTypes.set(types),
      error: () => this.roomTypes.set([]),
    });
    this.inventory.listRooms().subscribe({
      next: (rooms) =>
        this.allRooms.set(
          [...rooms].sort((a, b) => a.number.localeCompare(b.number, 'es', { numeric: true })),
        ),
      error: () => this.allRooms.set([]),
    });
    this.search();
  }

  /** Fecha mínima de salida: un día después de la llegada (o de hoy). */
  protected minCheckOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  protected search(): void {
    const filters = this.filters();
    this.loading.set(true);
    this.error.set(null);
    this.applied.set(filters);
    this.loadFreeRooms(filters);
    this.catalog.search(filters).subscribe({
      next: (items) => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.items.set([]);
        this.error.set(apiErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Con fechas, pide cuáles habitaciones están libres; sin fechas, se muestran todas. */
  private loadFreeRooms(filters: CatalogFilters): void {
    const { checkIn, checkOut } = filters;
    if (!checkIn || !checkOut) {
      this.freeRoomIds.set(null);
      return;
    }
    this.availability.findFree({ checkIn, checkOut }).subscribe({
      next: ({ rooms }) => this.freeRoomIds.set(new Set(rooms.map((room) => room.id))),
      error: () => this.freeRoomIds.set(new Set()),
    });
  }

  /** Buscador de la portada: busca y baja hasta los resultados. */
  protected searchFromHero(): void {
    this.search();
    scrollToId('habitaciones');
  }

  /** Clic en la foto centrada del carrusel: muestra solo ese tipo. */
  protected pickFeatured(index: number): void {
    const type = this.featured()[index];
    if (!type) return;
    this.form.controls.roomTypeId.setValue(type.id);
    this.search();
    scrollToId('habitaciones');
  }

  /** "Elegir fechas": sube al buscador y enfoca la fecha de llegada. */
  protected chooseDates(): void {
    scrollToId('buscar');
    document.querySelector<HTMLInputElement>('#buscar [formcontrolname="checkIn"]')?.focus({
      preventScroll: true,
    });
  }

  protected clear(): void {
    this.form.reset();
    this.search();
  }

  protected total(item: CatalogItem): number | null {
    return item.nights ? item.nights * item.pricePerNight : null;
  }

  /** Parámetros para reservar una habitación concreta. */
  protected reserveRoomParams({ room }: RoomCard) {
    const { checkIn, checkOut, guests } = this.applied();
    return { roomTypeId: room.roomTypeId, roomId: room.id, checkIn, checkOut, guests };
  }

  /** Parámetros para la pantalla de reserva (módulo de Reservas). */
  protected reserveParams(item: CatalogItem) {
    const v = this.form.getRawValue();
    return { roomTypeId: item.id, checkIn: v.checkIn, checkOut: v.checkOut, guests: v.guests };
  }

  private filters(): CatalogFilters {
    const v = this.form.getRawValue();
    const filters: CatalogFilters = {};
    if (v.checkIn) filters.checkIn = v.checkIn;
    if (v.checkOut) filters.checkOut = v.checkOut;
    if (v.guests) filters.guests = v.guests;
    if (v.roomTypeId) filters.roomTypeId = v.roomTypeId;
    if (v.minPrice !== null) filters.minPrice = v.minPrice;
    if (v.maxPrice !== null) filters.maxPrice = v.maxPrice;
    return filters;
  }
}

function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}
