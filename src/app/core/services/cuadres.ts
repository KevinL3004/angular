import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export type EstadoCuadre = 'borrador' | 'enviada' | 'aprobada' | 'observada';
export type ArchivoCuadre = 'pdf' | 'excel' | 'mural';

export interface CuadreResumen {
  id: string;
  asignacionId: string;
  estado: EstadoCuadre;
  periodoInicio: string;
  periodoFin: string;
  totalAsignadoQ: number;
  totalGastadoQ: number;
  saldoQ: number;
  generadoEn: string;
  enviadoEn: string | null;
  revisadoEn: string | null;
  escuela?: { id: string; nombre: string; codigoMineduc: string };
}

export interface PeriodoCuadre {
  asignacionId: string;
  periodoInicio: string;
  periodoFin: string;
  montoTotalQ: number;
  estadoAsignacion: string;
  cuadre: CuadreResumen | null;
}

export interface PasoCuadre {
  estado: EstadoCuadre;
  usuarioId: string;
  nombre: string;
  en: string;
  observaciones?: string;
}

export interface ResultadoCuadre {
  escuela: { nombre: string; codigoMineduc: string; municipio: string; departamento: string };
  periodo: { inicio: string; fin: string; diasEfectivos: number | null };
  estudiantes: number;
  totales: {
    asignadoQ: number; planificadoQ: number; gastadoQ: number; porVerificarQ: number;
    rechazadoQ: number; saldoQ: number; ejecucionPct: number;
  };
  conteo: { verificadas: number; porVerificar: number; rechazadas: number; sinNumeroFactura: number; sinArchivoFactura: number };
  facturas: {
    fecha: string; proveedor: string; nit: string | null; acreditadoMaga: boolean; numero: string | null;
    autorizacionFel: string | null; totalQ: number; archivo: boolean; recibida: boolean;
  }[];
  proveedores: { proveedor: string; nit: string | null; acreditadoMaga: boolean; compras: number; totalQ: number }[];
  alimentos: {
    alimento: string; unidad: string; planificado: number; comprado: number; diferencia: number;
    planificadoQ: number; gastadoQ: number; estado: 'completo' | 'faltante' | 'de_mas' | 'fuera_de_plan' | 'unidad_distinta';
  }[];
  inventario: { alimento: string; existencia: number; unidad: string }[];
  agriculturaFamiliar: { porcentaje: number; minimo: number; cumple: boolean; familiarQ: number; totalQ: number };
  alertas: string[];
  bloqueos: string[];
}

export interface CuadreDetalle extends CuadreResumen {
  resultado: ResultadoCuadre;
  historial: PasoCuadre[];
  observaciones: string | null;
}

export const ETIQUETA_ESTADO_CUADRE: Record<EstadoCuadre, string> = {
  borrador: 'Abierto',
  enviada: 'Enviado a la técnico',
  aprobada: 'Aprobado',
  observada: 'Devuelto con observaciones',
};

export const COLOR_ESTADO_CUADRE: Record<EstadoCuadre, string> = {
  borrador: 'gray',
  enviada: 'blue',
  aprobada: 'green',
  observada: 'yellow',
};

@Injectable({ providedIn: 'root' })
export class CuadresService {
  private api = `${environment.apiUrl}/cuadres`;
  constructor(private http: HttpClient) { }

  porEscuela(escuelaId: string): Observable<ApiResponse<PeriodoCuadre[]>> {
    return this.http.get<ApiResponse<PeriodoCuadre[]>>(`${this.api}/escuela/${escuelaId}`);
  }
  listar(estado?: EstadoCuadre): Observable<ApiResponse<CuadreResumen[]>> {
    const params: Record<string, string> = estado ? { estado } : {};
    return this.http.get<ApiResponse<CuadreResumen[]>>(this.api, { params });
  }
  detalle(id: string): Observable<ApiResponse<CuadreDetalle>> {
    return this.http.get<ApiResponse<CuadreDetalle>>(`${this.api}/${id}`);
  }
  archivo(id: string, tipo: ArchivoCuadre): Observable<Blob> {
    return this.http.get(`${this.api}/${id}/archivo/${tipo}`, { responseType: 'blob' });
  }
  generar(asignacionId: string): Observable<ApiResponse<CuadreDetalle>> {
    return this.http.post<ApiResponse<CuadreDetalle>>(`${this.api}/generar`, { asignacionId });
  }
  cerrar(id: string): Observable<ApiResponse<CuadreDetalle>> {
    return this.http.patch<ApiResponse<CuadreDetalle>>(`${this.api}/${id}/cerrar`, {});
  }
  aprobar(id: string): Observable<ApiResponse<CuadreDetalle>> {
    return this.http.patch<ApiResponse<CuadreDetalle>>(`${this.api}/${id}/aprobar`, {});
  }
  observar(id: string, observaciones: string): Observable<ApiResponse<CuadreDetalle>> {
    return this.http.patch<ApiResponse<CuadreDetalle>>(`${this.api}/${id}/observar`, { observaciones });
  }
}
