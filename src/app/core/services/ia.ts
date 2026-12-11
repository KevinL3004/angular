import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { AuthService } from './auth';

export interface LlenadoIa {
  campos: Record<string, string | number | boolean>;
  faltan: string[];
}

interface FormulariosIa {
  configurada: boolean;
  formularios: { clave: string; titulo: string; documento: string }[];
}

@Injectable({ providedIn: 'root' })
export class IaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/ia`;
  private readonly auth = inject(AuthService);
  private disponibles$?: Observable<FormulariosIa>;
  private rolConsultado: string | null = null;

  // Se pregunta una sola vez por rol qué formularios puede llenar este usuario con IA.
  disponibles(): Observable<FormulariosIa> {
    const rol = this.auth.rol();
    if (rol !== this.rolConsultado) this.disponibles$ = undefined;
    this.rolConsultado = rol;
    this.disponibles$ ??= this.http.get<ApiResponse<FormulariosIa>>(`${this.api}/formularios`).pipe(
      map(r => r.data ?? { configurada: false, formularios: [] }),
      catchError(() => of({ configurada: false, formularios: [] })),
      shareReplay(1),
    );
    return this.disponibles$;
  }

  llenar(formulario: string, archivo: File): Observable<ApiResponse<LlenadoIa>> {
    const datos = new FormData();
    datos.append('documento', archivo);
    return this.http.post<ApiResponse<LlenadoIa>>(`${this.api}/formularios/${encodeURIComponent(formulario)}`, datos);
  }
}

/** Copia a un formulario los valores que trajo la IA, sólo en campos que el formulario ya tiene. */
export function aplicarCampos<T extends object>(destino: T, campos: LlenadoIa['campos']): T {
  for (const [clave, valor] of Object.entries(campos)) {
    if (Object.prototype.hasOwnProperty.call(destino, clave)) (destino as Record<string, unknown>)[clave] = valor;
  }
  return destino;
}
