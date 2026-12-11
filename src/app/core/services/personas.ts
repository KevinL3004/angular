import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { Persona, PersonaDatos } from '../models/persona.model';

@Injectable({ providedIn: 'root' })
export class PersonasService {
  private api = `${environment.apiUrl}/personas`;
  constructor(private http: HttpClient) { }

  getAll(q = ''): Observable<ApiResponse<Persona[]>> {
    const params = q.trim() ? new HttpParams().set('q', q.trim()) : undefined;
    return this.http.get<ApiResponse<Persona[]>>(this.api, { params });
  }
  getById(id: string): Observable<ApiResponse<Persona>> {
    return this.http.get<ApiResponse<Persona>>(`${this.api}/${id}`);
  }
  crear(data: PersonaDatos): Observable<ApiResponse<Persona>> {
    return this.http.post<ApiResponse<Persona>>(this.api, data);
  }
  actualizar(id: string, data: Partial<PersonaDatos> & { activo?: boolean }): Observable<ApiResponse<Persona>> {
    return this.http.patch<ApiResponse<Persona>>(`${this.api}/${id}`, data);
  }
}
