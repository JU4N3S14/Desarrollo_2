import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Reservation, ReservationInput } from './models';

/** Creación de reservas (RF-03). */
@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/reservations`;

  create(input: ReservationInput): Observable<Reservation> {
    return this.http.post<Reservation>(this.url, input);
  }
}
