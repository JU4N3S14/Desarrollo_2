import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { RoomStock, RoomStockInput, StockAlert, SupplyItem } from './models';

/** Dotación por habitación, minibar y alertas de existencias bajas (RF-05). */
@Injectable({ providedIn: 'root' })
export class StockService {
  private readonly http = inject(HttpClient);
  private readonly itemsUrl = `${environment.apiUrl}/supply-items`;
  private readonly stockUrl = `${environment.apiUrl}/stock`;

  listItems(): Observable<SupplyItem[]> {
    return this.http.get<SupplyItem[]>(this.itemsUrl);
  }

  listAlerts(): Observable<StockAlert[]> {
    return this.http.get<StockAlert[]>(`${this.stockUrl}/alerts`);
  }

  listRoomStock(roomId: number): Observable<RoomStock[]> {
    return this.http.get<RoomStock[]>(`${this.stockUrl}/rooms/${roomId}`);
  }

  setRoomStock(roomId: number, itemId: number, input: RoomStockInput): Observable<RoomStock> {
    return this.http.put<RoomStock>(`${this.stockUrl}/rooms/${roomId}/items/${itemId}`, input);
  }

  restock(roomId: number, itemId: number, amount: number): Observable<RoomStock> {
    return this.http.post<RoomStock>(`${this.stockUrl}/rooms/${roomId}/items/${itemId}/restock`, {
      amount,
    });
  }

    /** Carga un consumo del minibar a la cuenta de una estadía en curso. */
  addConsumption(reservationId: number, itemId: number, quantity: number): Observable<unknown> {
    return this.http.post(`${environment.apiUrl}/consumptions`, {
      reservationId,
      itemId,
      quantity,
    });
  }

}
