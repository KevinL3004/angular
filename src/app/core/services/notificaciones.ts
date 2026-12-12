import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export interface Aviso {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  enlace: string;
  leida: boolean;
  creadoEn: string;
}

export interface ListaAvisos {
  noLeidas: number;
  avisos: Aviso[];
}

export interface PreferenciasAvisos {
  avisosCorreo: boolean;
  tieneCorreo?: boolean;
}

/** Ícono de cada tipo de aviso. */
export const ICONO_AVISO: Record<string, string> = {
  compra_proxima: 'shopping_cart',
  recepcion_pendiente: 'local_shipping',
  verificacion_pendiente: 'fact_check',
  plan_sin_confirmar: 'event_note',
  cierre_periodo: 'event_busy',
  compra_rechazada: 'report',
  compra_verificada: 'task_alt',
  cuadre_enviado: 'receipt_long',
  cuadre_aprobado: 'verified',
  cuadre_observado: 'rate_review',
};

/** Sólo se navega a rutas internas de SIPAE. */
export function enlaceInterno(enlace: string | null | undefined): string | null {
  return enlace && /^\/(?!\/)[a-z0-9/_-]*$/i.test(enlace) ? enlace : null;
}

@Injectable({ providedIn: 'root' })
export class NotificacionesService {
  private api = `${environment.apiUrl}/notificaciones`;
  /** Avisos sin leer; la campana del encabezado lo muestra. */
  readonly noLeidas = signal(0);

  constructor(private http: HttpClient) { }

  listar(): Observable<ApiResponse<ListaAvisos>> {
    return this.http.get<ApiResponse<ListaAvisos>>(this.api).pipe(
      tap(r => this.noLeidas.set(r?.data?.noLeidas ?? 0)),
    );
  }

  marcarLeida(id: string): Observable<ApiResponse<unknown>> {
    return this.http.patch<ApiResponse<unknown>>(`${this.api}/${id}/leida`, {}).pipe(
      tap(() => this.noLeidas.update(n => Math.max(0, n - 1))),
    );
  }

  marcarTodas(): Observable<ApiResponse<unknown>> {
    return this.http.patch<ApiResponse<unknown>>(`${this.api}/leidas`, {}).pipe(
      tap(() => this.noLeidas.set(0)),
    );
  }

  preferencias(): Observable<ApiResponse<PreferenciasAvisos>> {
    return this.http.get<ApiResponse<PreferenciasAvisos>>(`${this.api}/preferencias`);
  }

  cambiarPreferencias(avisosCorreo: boolean): Observable<ApiResponse<PreferenciasAvisos>> {
    return this.http.patch<ApiResponse<PreferenciasAvisos>>(`${this.api}/preferencias`, { avisosCorreo });
  }
}
