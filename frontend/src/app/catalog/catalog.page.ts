import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { apiErrorMessage } from '../core/api-error';
import { CatalogService } from '../core/catalog.service';
import { addDays, toIsoDate } from '../core/dates';
import { InventoryService } from '../core/inventory.service';
import { CatalogFilters, CatalogItem, RoomType } from '../core/models';
import { WaveCarousel } from '../shared/wave-carousel/wave-carousel';

/** Catálogo público de tipos de habitación con filtros (RF-01). */
@Component({
  selector: 'app-catalog-page',
  imports: [ReactiveFormsModule, CurrencyPipe, WaveCarousel],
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

  /** Tipos con imagen, para el carrusel de portada. */
  protected readonly featured = computed(() =>
    this.roomTypes()
      .filter((type) => type.images.length > 0)
      .map((type) => ({ id: type.id, title: type.name, image: type.images[0] })),
  );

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

  /** Clic en la tarjeta centrada del carrusel: filtra el catálogo por ese tipo. */
  protected pickFeatured(index: number): void {
    const type = this.featured()[index];
    if (!type) return;
    this.form.controls.roomTypeId.setValue(type.id);
    this.search();
  }

  protected clear(): void {
    this.form.reset();
    this.search();
  }

  protected total(item: CatalogItem): number | null {
    return item.nights ? item.nights * item.pricePerNight : null;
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
