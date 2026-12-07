import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AvailabilityFilters, FreeRoomsResult, OccupancyCalendar } from './models';

/** Disponibilidad por fechas y calendario de ocupación (RF-02). */
@Injectable({ providedIn: 'root' })
export class AvailabilityService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/availability`;

  findFree(filters: AvailabilityFilters): Observable<FreeRoomsResult> {
    let params = new HttpParams().set('checkIn', filters.checkIn).set('checkOut', filters.checkOut);
    if (filters.guests) params = params.set('guests', filters.guests);
    if (filters.roomTypeId) params = params.set('roomTypeId', filters.roomTypeId);
    return this.http.get<FreeRoomsResult>(this.url, { params });
  }

  calendar(month?: string): Observable<OccupancyCalendar> {
    const params = month ? new HttpParams().set('month', month) : new HttpParams();
    return this.http.get<OccupancyCalendar>(`${this.url}/calendar`, { params });
  }
}
