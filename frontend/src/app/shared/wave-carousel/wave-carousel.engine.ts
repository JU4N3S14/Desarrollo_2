/**
 * Motor del carrusel "ola" (adaptado del componente Wave Carousel de VeloxThemes).
 *
 * Un solo número, la posición `p` (índice fraccionario de la tarjeta centrada),
 * define la escala, el desplazamiento y la opacidad de cada tarjeta y la altura
 * de cada marca de la regla. El bucle de animación solo corre durante un
 * arrastre o un "snap" hacia una tarjeta.
 */

const TICK_MIN = 9; // px, altura de una marca lejos de la cresta
const TICK_MAX = 26; // px, altura en la cresta
const TICK_SIGMA = 2.1;
const MARK_EXTRA = 7; // px extra para las marcas que corresponden a una tarjeta
const TICK_BOX = 33; // px, alto del contenedor de cada marca
export const TICKS_PER_SLIDE = 7;
const FADE_FROM = 2.4; // a partir de cuántas tarjetas de distancia se desvanecen
const FADE_SPAN = 1.2;
const FLICK_MS = 160; // cuánto "lanza" un gesto rápido, en ms de recorrido proyectado
const DRAG_THRESHOLD = 4; // px antes de considerar que es un arrastre

export interface WaveCarouselOptions {
  /** Tarjeta centrada al montar. */
  startIndex: number;
  /** Se llama cuando cambia la tarjeta centrada. */
  onChange?: (index: number) => void;
  /** Se llama al hacer clic (o Enter) sobre la tarjeta que ya está centrada. */
  onPick?: (index: number) => void;
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const bump = (distance: number, sigma: number) =>
  Math.exp(-(distance * distance) / (2 * sigma * sigma));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

/**
 * Conecta el comportamiento a un carrusel ya renderizado. Devuelve una función
 * que deshace todo (listeners, animación y estilos en línea).
 */
export function mountWaveCarousel(root: HTMLElement, options: WaveCarouselOptions): () => void {
  const stage = root.querySelector<HTMLElement>('.wave__stage');
  const label = root.querySelector<HTMLElement>('.wave__label');
  const slides = [...root.querySelectorAll<HTMLElement>('.wave__slide')];
  const cards = slides.map((s) => s.querySelector<HTMLButtonElement>('.wave__card'));
  const ticks = [...root.querySelectorAll<HTMLElement>('.wave__tick')];
  const count = slides.length;
  if (!stage || !label || count < 2 || cards.some((c) => !c)) return () => undefined;

  // Ajustes de diseño: variables CSS del componente, leídas una vez al montar.
  const css = getComputedStyle(root);
  const setting = (property: string, fallback: number) => {
    const value = parseFloat(css.getPropertyValue(property));
    return Number.isFinite(value) ? value : fallback;
  };
  const falloff = setting('--wave-falloff', 0.76);
  const smallest = setting('--wave-smallest', 0.55);
  const gap = setting('--wave-gap', 2.8) / 100;
  const snapMs = setting('--wave-snap', 500);
  const scaleAt = (distance: number) => smallest + (1 - smallest) * bump(distance, falloff);
  const perSlide = (ticks.length - 1) / (count - 1);
  const reducedMotion =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  const abort = new AbortController();
  const { signal } = abort;

  let p = clamp(options.startIndex, 0, count - 1);
  let target = p;
  let current = Math.round(p);
  let tween: { from: number; to: number; start: number } | null = null;
  let raf = 0;

  const paint = () => {
    // Separación constante: se suman los anchos escalados y se centra la posición p.
    const widths = slides.map((_, i) => scaleAt(i - p));
    const offsets = [0];
    for (let i = 1; i < count; i++) {
      offsets[i] = offsets[i - 1] + (widths[i - 1] + widths[i]) / 2 + gap;
    }
    const i0 = clamp(Math.floor(p), 0, count - 2);
    const anchor = offsets[i0] + (p - i0) * (offsets[i0 + 1] - offsets[i0]);

    slides.forEach((slide, i) => {
      const distance = Math.abs(i - p);
      const opacity = 1 - clamp((distance - FADE_FROM) / FADE_SPAN, 0, 1);
      slide.style.transform = `translateX(${((offsets[i] - anchor) * 100).toFixed(2)}%) scale(${widths[i].toFixed(4)})`;
      slide.style.opacity = opacity.toFixed(3);
      slide.style.zIndex = String(100 - Math.round(distance * 10));
      slide.style.visibility = opacity < 0.01 ? 'hidden' : '';
    });

    const crest = p * perSlide;
    ticks.forEach((tick, j) => {
      const mark = j % perSlide === 0;
      const height =
        TICK_MIN + (TICK_MAX - TICK_MIN) * bump(j - crest, TICK_SIGMA) + (mark ? MARK_EXTRA : 0);
      tick.style.transform = `scaleY(${(height / TICK_BOX).toFixed(4)})`;
      if (mark) {
        tick.style.setProperty('--active', clamp(1 - Math.abs(j / perSlide - p), 0, 1).toFixed(3));
      }
    });
    label.style.setProperty('--x', `${(1 + crest * 8).toFixed(2)}px`);

    const index = clamp(Math.round(p), 0, count - 1);
    if (index !== current) {
      current = index;
      options.onChange?.(index);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (tween) {
      const t = clamp((now - tween.start) / snapMs, 0, 1);
      p = tween.from + (tween.to - tween.from) * easeOut(t);
      if (t >= 1) tween = null;
    }
    paint();
    if (tween) raf = requestAnimationFrame(frame);
  };
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const go = (index: number) => {
    target = clamp(index, 0, count - 1);
    if (reducedMotion) {
      tween = null;
      p = target;
      paint();
      return;
    }
    tween = { from: p, to: target, start: performance.now() };
    schedule();
  };

  // Arrastre y "flick". Sin pointer capture: cambiaría el destino del clic que sigue
  // a la pulsación, y hacer clic en una tarjeta es la forma de centrarla.
  let down = false;
  let moved = false;
  let startX = 0;
  let startP = 0;
  let lastX = 0;
  let lastT = 0;
  let velocity = 0;
  let pitch = 1;

  stage.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      down = true;
      moved = false;
      tween = null;
      startX = lastX = event.clientX;
      lastT = event.timeStamp;
      velocity = 0;
      startP = p;
      pitch = slides[0].offsetWidth * ((1 + scaleAt(1)) / 2 + gap) || 1; // px por tarjeta
    },
    { signal },
  );
  window.addEventListener(
    'pointermove',
    (event) => {
      if (!down) return;
      const dx = event.clientX - startX;
      if (!moved && Math.abs(dx) > DRAG_THRESHOLD) {
        moved = true;
        root.setAttribute('data-dragging', '');
      }
      const dt = event.timeStamp - lastT;
      if (dt > 0) velocity = (event.clientX - lastX) / dt;
      lastX = event.clientX;
      lastT = event.timeStamp;
      if (moved) {
        p = target = clamp(startP - dx / pitch, 0, count - 1);
        schedule();
      }
    },
    { signal },
  );
  const release = () => {
    if (!down) return;
    down = false;
    root.removeAttribute('data-dragging');
    if (moved) go(Math.round(p - (velocity / pitch) * FLICK_MS));
    else if (p !== Math.round(p)) go(Math.round(p));
  };
  window.addEventListener('pointerup', release, { signal });
  window.addEventListener('pointercancel', release, { signal });

  cards.forEach((card, i) => {
    card!.addEventListener(
      'click',
      (event) => {
        // detail es 0 cuando se activa con teclado, que nunca viene de un arrastre.
        if (moved && event.detail !== 0) return;
        if (i === current && !tween) options.onPick?.(i);
        else go(i);
      },
      { signal },
    );
    // Con Tab se puede llegar a una tarjeta fuera de vista: se trae al centro.
    card!.addEventListener(
      'focus',
      () => {
        let keyboard: boolean;
        try {
          keyboard = card!.matches(':focus-visible');
        } catch {
          keyboard = true; // navegadores sin :focus-visible
        }
        if (keyboard && i !== Math.round(target)) go(i);
      },
      { signal },
    );
  });

  let focusRun = 0;
  root.addEventListener(
    'keydown',
    (event) => {
      const keys: Record<string, number> = {
        ArrowRight: Math.round(target) + 1,
        ArrowLeft: Math.round(target) - 1,
        Home: 0,
        End: count - 1,
      };
      const index = keys[event.key];
      if (index === undefined) return;
      event.preventDefault();
      go(index);
      // Una tarjeta lejana sigue oculta hasta que la ola la trae; se reintenta el foco
      // unos cuadros en vez de perderlo.
      const card = cards[clamp(index, 0, count - 1)]!;
      const run = ++focusRun;
      let tries = 0;
      const focusCard = () => {
        const active = document.activeElement;
        const outside = active && active !== document.body && !root.contains(active);
        if (signal.aborted || run !== focusRun || outside) return;
        card.focus({ preventScroll: true });
        if (document.activeElement !== card && ++tries < 90) requestAnimationFrame(focusCard);
      };
      focusCard();
    },
    { signal },
  );

  paint();
  root.setAttribute('data-ready', '');

  return () => {
    abort.abort();
    cancelAnimationFrame(raf);
    root.removeAttribute('data-dragging');
    root.removeAttribute('data-ready');
    for (const element of [...slides, ...ticks, label]) element.removeAttribute('style');
  };
}
