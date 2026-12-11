import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

export interface EscuelaPlan { id: string; nombre: string; municipio: string; departamento: string }

export interface AsignacionConPlan {
  grupos: string[];
  asignacion: {
    id: string; estado: string; menu: { id: string; nombre: string };
    periodoInicio: string; periodoFin: string; montoTotalQ: number; inscritos: number; diasEfectivos: number;
  };
  plan: { id: string; estado: string; costoEstimadoQ: number | null } | null;
}

export interface ProveedorPlan { id: string; nombre: string; acreditadoMaga: boolean; municipio: string | null }

export interface ItemPlan {
  id: string;
  alimentoId: string;
  alimento: string;
  cantidad: number;
  unidad: string;
  precioUnitarioQ: number | null;
  fechaCompra: string;
  frecuencia: string;
  origenCompra: string;
  observacion: string | null;
  proveedorId: string | null;
  precioReferencia: { q: number | null; unidad: string; fuente: string | null; fecha: string | null };
  subtotalQ: number | null;
  proveedor: string | null;
  sugeridos: ProveedorPlan[];
}

export interface SemanaPlan {
  semana: number; desde: string; hasta: string; dias: number;
  presupuestoQ: number; comprasQ: number; itemsSinPrecio: number;
}

export interface DetallePlan {
  plan: {
    id: string; estado: string; grupoBeneficiario: string | null; numEstudiantes: number;
    costoEstimadoQ: number | null; generadoEn: string; editable: boolean;
  };
  asignacion: {
    id: string; escuela: { id: string; nombre: string; municipio: string }; menu: { id: string; nombre: string };
    montoTotalQ: number; periodoInicio: string; periodoFin: string; diasEfectivos: number;
  };
  opciones: string[];
  dias: { fecha: string; opcionCodigo: string }[];
  items: ItemPlan[];
  semanas: SemanaPlan[];
  agriculturaFamiliar: {
    porcentaje: number | null; minimo: number; cumple: boolean;
    familiarQ: number; sinClasificarQ: number; totalConPrecioQ: number;
  };
  proveedores: ProveedorPlan[];
  alertas: string[];
  notas: string | null;
}

export interface CambioItem {
  cantidadAComprar?: number;
  precioUnitarioQ?: number;
  proveedorId?: string | null;
  fechaCompraSugerida?: string;
}

@Injectable({ providedIn: 'root' })
export class PlanesService {
  private api = `${environment.apiUrl}/planes`;
  constructor(private http: HttpClient) { }

  escuelas(): Observable<ApiResponse<EscuelaPlan[]>> {
    return this.http.get<ApiResponse<EscuelaPlan[]>>(`${this.api}/escuelas`);
  }
  listar(escuelaId: string): Observable<ApiResponse<AsignacionConPlan[]>> {
    return this.http.get<ApiResponse<AsignacionConPlan[]>>(this.api, { params: new HttpParams().set('escuelaId', escuelaId) });
  }
  detalle(id: string): Observable<ApiResponse<DetallePlan>> {
    return this.http.get<ApiResponse<DetallePlan>>(`${this.api}/${id}`);
  }
  generar(asignacionId: string, grupoBeneficiario?: string): Observable<ApiResponse<DetallePlan>> {
    return this.http.post<ApiResponse<DetallePlan>>(`${this.api}/generar`, { asignacionId, ...(grupoBeneficiario && { grupoBeneficiario }) });
  }
  cambiarDias(id: string, dias: { fecha: string; opcionCodigo: string }[]): Observable<ApiResponse<DetallePlan>> {
    return this.http.patch<ApiResponse<DetallePlan>>(`${this.api}/${id}/dias`, { dias });
  }
  actualizarItem(id: string, itemId: string, cambio: CambioItem): Observable<ApiResponse<DetallePlan>> {
    return this.http.patch<ApiResponse<DetallePlan>>(`${this.api}/${id}/items/${itemId}`, cambio);
  }
  confirmar(id: string): Observable<ApiResponse<DetallePlan>> {
    return this.http.patch<ApiResponse<DetallePlan>>(`${this.api}/${id}/confirmar`, {});
  }
}
