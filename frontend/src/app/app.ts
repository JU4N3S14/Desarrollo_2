import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);

  /** En la portada la barra va transparente sobre la foto. */
  protected readonly overlay = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.isHome()),
    ),
    { initialValue: this.isHome() },
  );

  protected readonly year = new Date().getFullYear();

  private isHome(): boolean {
    return this.router.url.split(/[?#]/)[0] === '/';
  }
}
