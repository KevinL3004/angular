import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';

@Injectable({ providedIn: 'root' })
export class ComprasService {
  private api = `${environment.apiUrl}/compras`;
  constructor(private http: HttpClient) { }

  // Asignaciones
  getAsignaciones(escuelaId: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.api}/asignaciones/${escuelaId}`);
  }
  getAsignacionActiva(escuelaId: string): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.api}/asignaciones/${escuelaId}/activa`);
  }
  cerrarAsignacion(id: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.api}/asignaciones/${id}/cerrar`, {});
  }

  // Proveedores
  getProveedores(escuelaId: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.api}/proveedores/${escuelaId}`);
  }
  crearProveedor(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}/proveedores`, data);
  }
  toggleProveedor(id: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.api}/proveedores/${id}/toggle`, {});
  }

  // Planes confirmados por la OPF (se generan en Plan de compras)
  getPlanes(escuelaId: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.api}/planes/${escuelaId}`);
  }

  // Compras realizadas
  leerFacturaFel(escuelaId: string, xml: File): Observable<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('xml', xml);
    return this.http.post<ApiResponse<any>>(`${this.api}/factura-fel/${escuelaId}`, formData);
  }
  getCompras(escuelaId: string): Observable<ApiResponse<any[]>> {
    return this.http.get<ApiResponse<any[]>>(`${this.api}/realizadas/${escuelaId}`);
  }
  registrarCompra(data: any): Observable<ApiResponse<any>> {
    return this.http.post<ApiResponse<any>>(`${this.api}/realizadas`, data);
  }
  subirFactura(compraId: string, factura: File): Observable<ApiResponse<any>> {
    const formData = new FormData();
    formData.append('factura', factura);
    return this.http.post<ApiResponse<any>>(`${this.api}/realizadas/${compraId}/factura`, formData);
  }
  descargarFactura(compraId: string): Observable<Blob> {
    return this.http.get(`${this.api}/realizadas/${compraId}/factura`, { responseType: 'blob' });
  }
  getConciliacion(compraId: string): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.api}/realizadas/${compraId}/conciliacion`);
  }
  verificarCompra(id: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.api}/realizadas/${id}/verificar`, {});
  }
  registrarRecepcion(id: string, data: { conforme: boolean; observaciones?: string }): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.api}/realizadas/${id}/recepcion`, data);
  }
  rechazarCompra(id: string, motivo: string): Observable<ApiResponse<any>> {
    return this.http.patch<ApiResponse<any>>(`${this.api}/realizadas/${id}/rechazar`, { motivo });
  }

  // Resumen presupuestario
  getResumen(escuelaId: string): Observable<ApiResponse<any>> {
    return this.http.get<ApiResponse<any>>(`${this.api}/resumen/${escuelaId}`);
  }
}