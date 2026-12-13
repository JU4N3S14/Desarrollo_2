import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth.service';
import { Role, ROLE_LABELS } from './core/models';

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

  private isHome(): boolean {
    return this.router.url.split(/[?#]/)[0] === '/';
  }
}
