import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Bill, Reservation, ReservationInput, ReservationStatus, StaffReservation,} from './models';

/** Creación de reservas (RF-03). */
@Injectable({ providedIn: 'root' })
export class ReservationsService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/reservations`;

  create(input: ReservationInput): Observable<Reservation> {
    return this.http.post<Reservation>(this.url, input);
  }

    listByStatus(status: ReservationStatus): Observable<StaffReservation[]> {
    return this.http.get<StaffReservation[]>(this.url, { params: { status } });
  }

  checkIn(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.url}/${id}/check-in`, {});
  }

  checkOut(id: number): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.url}/${id}/check-out`, {});
  }

  changeRoom(id: number, roomId: number, reason: string): Observable<Reservation> {
    return this.http.post<Reservation>(`${this.url}/${id}/room-change`, { roomId, reason });
  }

  getBill(id: number): Observable<Bill> {
    return this.http.get<Bill>(`${this.url}/${id}/bill`);
  }

  getBillPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/bill/pdf`, { responseType: 'blob' });
  }

}
