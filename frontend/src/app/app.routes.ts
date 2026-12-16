import { Routes } from '@angular/router';
import { roleGuard } from './core/auth.guard';
import { Role } from './core/models';

export const routes: Routes = [
  {
    path: '',
    title: 'Habitaciones · Hotel Bahía',
    loadComponent: () => import('./catalog/catalog.page').then((m) => m.CatalogPage),
  },
  {
    path: 'reservar',
    title: 'Reservar habitación · Hotel Bahía',
    loadComponent: () => import('./reservations/reservation.page').then((m) => m.ReservationPage),
  },
  {
    path: 'admin/panel',
    title: 'Panel · Hotel Bahía',
    canActivate: [roleGuard(Role.Admin)],
    loadComponent: () => import('./admin/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'admin/inventario',
    title: 'Inventario · Hotel Bahía',
    canActivate: [roleGuard(Role.Admin)],
    loadComponent: () => import('./admin/inventory/inventory.page').then((m) => m.InventoryPage),
  },
  {
    path: 'login',
    title: 'Ingresar · Hotel Bahía',
    loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'admin/disponibilidad',
    title: 'Disponibilidad · Hotel Bahía',
    canActivate: [roleGuard(Role.Admin, Role.Receptionist)],
    loadComponent: () =>
      import('./admin/availability/availability.page').then((m) => m.AvailabilityPage),
  },
  {
    path: 'admin/dotacion',
    title: 'Dotación · Hotel Bahía',
    canActivate: [roleGuard(Role.Admin, Role.Receptionist)],
    loadComponent: () => import('./admin/stock/stock.page').then((m) => m.StockPage),
  },

  {
    path: 'admin/recepcion',
    title: 'Recepción · Hotel Bahía',
    canActivate: [roleGuard(Role.Admin, Role.Receptionist)],
    loadComponent: () => import('./admin/reception/reception.page').then((m) => m.ReceptionPage),
  },

  { path: '**', redirectTo: '' },
];
