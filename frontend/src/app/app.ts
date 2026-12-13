import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { catchError, filter, map, of } from 'rxjs';
import { AuthService } from './core/auth.service';
import { Role, ROLE_LABELS } from './core/models';
import { StatusService } from './core/status.service';

export const REPOSITORY_URL = 'https://github.com/JU4N3S14/Desarrollo_2';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  /** En la portada la barra va transparente sobre la foto. */
  protected readonly overlay = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.isHome()),
    ),
    { initialValue: this.isHome() },
  );

  protected readonly year = new Date().getFullYear();
  protected readonly user = this.auth.user;
  protected readonly roleLabels = ROLE_LABELS;

  /** Recepción y administración ven las pantallas internas. */
  protected readonly isStaff = computed(() => {
    const role = this.user()?.role;
    return role === Role.Admin || role === Role.Receptionist;
  });

  protected readonly isAdmin = computed(() => this.user()?.role === Role.Admin);

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }

  /** Versión y commit publicados; si la API no responde, el pie no los muestra. */
  protected readonly version = toSignal(
    inject(StatusService)
      .version()
      .pipe(catchError(() => of(null))),
    { initialValue: null },
  );

  protected commitUrl(commit: string): string | null {
    return /^[0-9a-f]{7,40}$/i.test(commit) ? `${REPOSITORY_URL}/commit/${commit}` : null;
  }

  private isHome(): boolean {
    return this.router.url.split(/[?#]/)[0] === '/';
  }
}
