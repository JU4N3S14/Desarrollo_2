import { Routes } from '@angular/router';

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
    // TODO(Seguridad): proteger con el guard de rol Administrador cuando exista.
    path: 'admin/inventario',
    title: 'Inventario · Hotel Bahía',
    loadComponent: () => import('./admin/inventory/inventory.page').then((m) => m.InventoryPage),
  },
  {
    // TODO(Seguridad): proteger con el guard de rol Recepcionista/Administrador cuando exista.
    path: 'admin/disponibilidad',
    title: 'Disponibilidad · Hotel Bahía',
    loadComponent: () =>
      import('./admin/availability/availability.page').then((m) => m.AvailabilityPage),
  },
  { path: '**', redirectTo: '' },
];
