import { Component, computed, input } from '@angular/core';

/** Ícono (trazo de 24px) según el nombre de la amenidad; si no se reconoce, un check. */
const ICONS: [RegExp, string][] = [
  [/wi-?fi/i, 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01'],
  [/tv/i, 'M4 5h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM8 21h8'],
  [
    /jacuzzi/i,
    'M3 17c2 0 2-1.5 4.5-1.5S9.5 17 12 17s2.5-1.5 4.5-1.5S19 17 21 17M3 13c2 0 2-1.5 4.5-1.5S9.5 13 12 13s2.5-1.5 4.5-1.5S19 13 21 13M8 8h.01M12 6h.01M16 8h.01',
  ],
  [/baño/i, 'M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM6 12V5a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2'],
  [/aire/i, 'M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7'],
  [
    /minibar/i,
    'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM6 9h12M9 5v2M9 12v3',
  ],
  [
    /mar|vista/i,
    'M3 18c2 0 2-1.5 4.5-1.5S9.5 18 12 18s2.5-1.5 4.5-1.5S19 18 21 18M7 13a5 5 0 0 1 10 0M12 4v2M5.6 7.6 7 9M18.4 7.6 17 9',
  ],
  [
    /cocin/i,
    'M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h2M20 10h2M9 6c0-1 1-1 1-2M14 6c0-1 1-1 1-2',
  ],
  [/escritorio/i, 'M3 11h18M5 11v9M19 11v9M14 11V8l3-3M17 5l2 2'],
];
const CHECK = 'M5 12l5 5 9-10';

@Component({
  selector: 'app-amenity-icon',
  template: `<svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="path()" /></svg>`,
  styles: `
    :host {
      display: inline-flex;
      width: 1rem;
      height: 1rem;
    }
    svg {
      width: 100%;
      height: 100%;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class AmenityIcon {
  readonly name = input.required<string>();
  protected readonly path = computed(
    () => ICONS.find(([pattern]) => pattern.test(this.name()))?.[1] ?? CHECK,
  );
}
