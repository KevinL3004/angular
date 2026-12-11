import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export interface Periodo {
  id: string;
  anio: number;
  nombre: string;
  fechaInicio: string;
  fechaFin: string;
  diasEfectivos: number;
  minimoAgriculturaFamiliar: number;
  activo: boolean;
}

export interface MontoNivel {
  nivel: string;
  montoDiarioQ: string;
}

export interface Sugerencia {
  criterios: { renglones: string[]; departamento: string; niveles: string[]; diasEfectivos: number; montos: Record<string, number> };
  sugeridas: { escuela: any; inscritos: number; montoQ: number; yaAsignada: boolean }[];
  incompletas: { escuela: any; falta: string }[];
}

export interface ResultadoConfirmacion {
  creadas: number;
  totalQ: number;
  omitidas: { escuelaId: string; nombre: string; motivo: string }[];
}

@Injectable({ providedIn: 'root' })
export class PlanificacionService {
  private api = environment.apiUrl;
  constructor(private http: HttpClient) { }

  periodos(): Observable<ApiResponse<Periodo[]>> {
    return this.http.get<ApiResponse<Periodo[]>>(`${this.api}/periodos`);
  }
  crearPeriodo(data: Omit<Periodo, 'id' | 'activo'>): Observable<ApiResponse<Periodo>> {
    return this.http.post<ApiResponse<Periodo>>(`${this.api}/periodos`, data);
  }
  actualizarPeriodo(id: string, data: Partial<Periodo>): Observable<ApiResponse<Periodo>> {
    return this.http.patch<ApiResponse<Periodo>>(`${this.api}/periodos/${id}`, data);
  }
  montos(): Observable<ApiResponse<MontoNivel[]>> {
    return this.http.get<ApiResponse<MontoNivel[]>>(`${this.api}/montos-nivel`);
  }
  actualizarMonto(nivel: string, montoDiarioQ: number): Observable<ApiResponse<MontoNivel>> {
    return this.http.patch<ApiResponse<MontoNivel>>(`${this.api}/montos-nivel/${nivel}`, { montoDiarioQ });
  }
  sugerencia(menuId: string, periodoId: string, renglones: string): Observable<ApiResponse<Sugerencia>> {
    let params = new HttpParams().set('menuId', menuId).set('periodoId', periodoId);
    if (renglones) params = params.set('renglones', renglones);
    return this.http.get<ApiResponse<Sugerencia>>(`${this.api}/asignaciones/sugerencia`, { params });
  }
  confirmar(menuId: string, periodoId: string, escuelaIds: string[]): Observable<ApiResponse<ResultadoConfirmacion>> {
    return this.http.post<ApiResponse<ResultadoConfirmacion>>(`${this.api}/asignaciones/confirmar`, { menuId, periodoId, escuelaIds });
  }
  asignaciones(periodoId: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.api}/asignaciones`, { params: { periodoId } });
  }
}
