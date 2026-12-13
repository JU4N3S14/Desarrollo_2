import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { VersionInfo } from './models';

/** Estado del sistema publicado por el backend. */
@Injectable({ providedIn: 'root' })
export class StatusService {
  private readonly http = inject(HttpClient);

  version(): Observable<VersionInfo> {
    return this.http.get<VersionInfo>(`${environment.apiUrl}/version`);
  }
}
