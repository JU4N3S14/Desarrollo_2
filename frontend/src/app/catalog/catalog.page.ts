import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { apiErrorMessage } from '../core/api-error';
import { CatalogService } from '../core/catalog.service';
import { addDays, toIsoDate } from '../core/dates';
import { InventoryService } from '../core/inventory.service';
import { CatalogFilters, CatalogItem, RoomType } from '../core/models';
import { AmenityIcon } from '../shared/amenity-icon/amenity-icon';
import { WaveCarousel } from '../shared/wave-carousel/wave-carousel';

export interface Badge {
  text: string;
  tone: 'sand' | 'ocean';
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

  protected readonly today = toIsoDate(new Date());
  protected readonly roomTypes = signal<RoomType[]>([]);
  protected readonly items = signal<CatalogItem[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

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
    this.search();
  }

  /** Fecha mínima de salida: un día después de la llegada (o de hoy). */
  protected minCheckOut(): string {
    return addDays(this.form.controls.checkIn.value || this.today, 1);
  }

  protected search(): void {
    this.loading.set(true);
    this.error.set(null);
    this.catalog.search(this.filters()).subscribe({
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
