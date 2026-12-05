import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Room, RoomInput, RoomStatus, RoomType, RoomTypeInput } from './models';

/** CRUD de tipos de habitación y habitaciones (RF-04). */
@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly typesUrl = `${environment.apiUrl}/room-types`;
  private readonly roomsUrl = `${environment.apiUrl}/rooms`;

  listRoomTypes(): Observable<RoomType[]> {
    return this.http.get<RoomType[]>(this.typesUrl);
  }

  createRoomType(input: RoomTypeInput): Observable<RoomType> {
    return this.http.post<RoomType>(this.typesUrl, input);
  }

  updateRoomType(id: number, input: Partial<RoomTypeInput>): Observable<RoomType> {
    return this.http.patch<RoomType>(`${this.typesUrl}/${id}`, input);
  }

  deleteRoomType(id: number): Observable<void> {
    return this.http.delete<void>(`${this.typesUrl}/${id}`);
  }

  listRooms(filters: { status?: RoomStatus; roomTypeId?: number } = {}): Observable<Room[]> {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.roomTypeId) params = params.set('roomTypeId', filters.roomTypeId);
    return this.http.get<Room[]>(this.roomsUrl, { params });
  }

  createRoom(input: RoomInput): Observable<Room> {
    return this.http.post<Room>(this.roomsUrl, input);
  }

  updateRoom(id: number, input: Partial<RoomInput>): Observable<Room> {
    return this.http.patch<Room>(`${this.roomsUrl}/${id}`, input);
  }

  updateRoomStatus(id: number, status: RoomStatus): Observable<Room> {
    return this.http.patch<Room>(`${this.roomsUrl}/${id}/status`, { status });
  }

  deleteRoom(id: number): Observable<void> {
    return this.http.delete<void>(`${this.roomsUrl}/${id}`);
  }
}
