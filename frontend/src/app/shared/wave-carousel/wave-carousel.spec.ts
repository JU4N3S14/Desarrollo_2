import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CarouselSlide, WaveCarousel } from './wave-carousel';

const SLIDES: CarouselSlide[] = [
  { title: 'Sencilla', image: '/images/rooms/sencilla.svg' },
  { title: 'Doble', image: '/images/rooms/doble.svg' },
  { title: 'Suite', image: '/images/rooms/suite.svg' },
];

@Component({
  imports: [WaveCarousel],
  template: `<app-wave-carousel [slides]="slides()" (picked)="picked.push($event)" />`,
})
class Host {
  readonly slides = signal(SLIDES);
  readonly picked: number[] = [];
}

describe('WaveCarousel', () => {
  beforeEach(() => {
    // Sin animación: con "reduce motion" el motor mueve las tarjetas al instante.
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });

  afterEach(() => vi.unstubAllGlobals());

  async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const cards = [...el.querySelectorAll<HTMLButtonElement>('.wave__card')];
    const label = () => el.querySelector('.wave__label')?.textContent?.replace(/\s+/g, '').trim();
    return { fixture, el, cards, label };
  }

  it('centra la tarjeta del medio y la anuncia en la etiqueta', async () => {
    const { el, cards, label } = await render();
    expect(el.querySelector('.wave')?.hasAttribute('data-ready')).toBe(true);
    expect(cards).toHaveLength(3);
    expect(cards[1].getAttribute('aria-current')).toBe('true');
    expect(label()).toBe('[Doble]');
    // 2 tramos × 7 marcas + 1, con una marca resaltada por tarjeta.
    expect(el.querySelectorAll('.wave__tick')).toHaveLength(15);
    expect(el.querySelectorAll('.wave__tick--mark')).toHaveLength(3);
  });

  it('las tarjetas laterales son más pequeñas que la central', async () => {
    const { el } = await render();
    const scales = [...el.querySelectorAll<HTMLElement>('.wave__slide')].map((s) =>
      Number(/scale\(([\d.]+)\)/.exec(s.style.transform)?.[1]),
    );
    expect(scales[1]).toBe(1);
    expect(scales[0]).toBeLessThan(1);
    expect(scales[2]).toBeLessThan(1);
  });

  it('se mueve con las flechas, Inicio y Fin', async () => {
    const { fixture, el, cards, label } = await render();
    const root = el.querySelector<HTMLElement>('.wave')!;
    const press = async (key: string) => {
      root.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    };

    await press('ArrowRight');
    expect(label()).toBe('[Suite]');
    expect(cards[2].getAttribute('aria-current')).toBe('true');

    await press('ArrowRight'); // ya está en la última
    expect(label()).toBe('[Suite]');

    await press('Home');
    expect(label()).toBe('[Sencilla]');

    await press('End');
    expect(label()).toBe('[Suite]');

    await press('ArrowLeft');
    expect(label()).toBe('[Doble]');
  });

  it('un clic en una tarjeta lateral la centra; en la central emite picked', async () => {
    const { fixture, cards, label } = await render();
    const host = fixture.componentInstance;

    cards[0].click();
    await fixture.whenStable();
    expect(label()).toBe('[Sencilla]');
    expect(host.picked).toEqual([]);

    cards[0].click();
    expect(host.picked).toEqual([0]);
  });

  it('se vuelve a montar si cambian las tarjetas', async () => {
    const { fixture, el, label } = await render();
    fixture.componentInstance.slides.set(SLIDES.slice(0, 2));
    await fixture.whenStable();
    expect(el.querySelectorAll('.wave__card')).toHaveLength(2);
    expect(el.querySelectorAll('.wave__tick')).toHaveLength(8);
    expect(label()).toBe('[Sencilla]');
  });
});
