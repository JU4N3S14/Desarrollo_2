import {
  afterRenderEffect,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { mountWaveCarousel, TICKS_PER_SLIDE } from './wave-carousel.engine';

export interface CarouselSlide {
  title: string;
  image: string;
}

/**
 * Carrusel en forma de ola: la tarjeta central es la más grande y las demás se
 * encogen a los lados. Se arrastra, se lanza, se navega con flechas/Inicio/Fin y
 * al hacer clic en la tarjeta centrada emite `picked`.
 *
 * Diseño adaptado de "Wave Carousel" de VeloxThemes (https://veloxthemes.com).
 */
@Component({
  selector: 'app-wave-carousel',
  templateUrl: './wave-carousel.html',
  styleUrl: './wave-carousel.scss',
})
export class WaveCarousel {
  readonly slides = input.required<CarouselSlide[]>();
  /** Nombre accesible del carrusel. */
  readonly label = input('Carrusel');
  /** Índice de la tarjeta centrada sobre la que se hizo clic. */
  readonly picked = output<number>();

  protected readonly active = signal(0);
  /** Una marca por cada 1/7 de tarjeta; `true` = marca que corresponde a una tarjeta. */
  protected readonly ticks = computed(() =>
    Array.from(
      { length: (Math.max(this.slides().length, 2) - 1) * TICKS_PER_SLIDE + 1 },
      (_, j) => j % TICKS_PER_SLIDE === 0,
    ),
  );
  protected readonly rulerWidth = computed(() => this.ticks().length * 8 - 6);

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');

  constructor() {
    let cleanup: (() => void) | undefined;
    // Se (re)monta después de renderizar, cada vez que cambian las tarjetas.
    afterRenderEffect(() => {
      const start = Math.floor((this.slides().length - 1) / 2);
      cleanup?.();
      this.active.set(start);
      cleanup = mountWaveCarousel(this.root().nativeElement, {
        startIndex: start,
        onChange: (index) => this.active.set(index),
        onPick: (index) => this.picked.emit(index),
      });
    });
    inject(DestroyRef).onDestroy(() => cleanup?.());
  }
}
