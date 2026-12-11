import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api-response.model';
import { AuthResponse, Usuario, ROL_PERMISOS } from '../models/user.model';

// La sesión se cierra tras 15 minutos sin usar el sistema (ver core/services/sesion.ts).
export const INACTIVIDAD_MS = 15 * 60 * 1000;
const CLAVE_TOKEN = 'access_token';
const CLAVE_USUARIO = 'usuario';
export const CLAVE_ACTIVIDAD = 'ultima_actividad';

export type MotivoSalida = 'inactividad' | 'expirada';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = environment.apiUrl;

  private _usuario = signal<Usuario | null>(null);
  private _token = signal<string | null>(null);

  usuario = this._usuario.asReadonly();
  token = this._token.asReadonly();
  loggedIn = computed(() => !!this._token());
  rol = computed(() => this._usuario()?.rol ?? null);

  constructor(private http: HttpClient, private router: Router) {
    localStorage.removeItem('refresh_token'); // quedaba de la versión anterior
    // Una sesión guardada solo sirve si se usó hace menos de 15 minutos y el token no venció.
    const token = localStorage.getItem(CLAVE_TOKEN);
    if (token && !this.inactivoDemasiado() && !tokenVencido(token)) {
      this._token.set(token);
      this._usuario.set(this._loadUsuario());
    } else {
      this._limpiarSesion();
    }
  }

  login(username: string, password: string): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(
      `${this.api}/auth/login`, { username, password }
    ).pipe(
      tap(res => {
        if (res.respuesta === 'success') {
          this.registrarActividad();
          this._guardarSesion(res.data.access_token, res.data.usuario);
        }
      })
    );
  }

  // Pide un token nuevo con el vigente. Lo usa SesionService mientras la persona trabaja.
  renovar(): Observable<ApiResponse<{ access_token: string }>> {
    return this.http.post<ApiResponse<{ access_token: string }>>(`${this.api}/auth/renovar`, {}).pipe(
      tap(res => {
        if (res.respuesta === 'success' && this._token()) {
          localStorage.setItem(CLAVE_TOKEN, res.data.access_token);
          this._token.set(res.data.access_token);
        }
      })
    );
  }

  logout(motivo?: MotivoSalida): void {
    this._limpiarSesion();
    this.router.navigate(['/auth/login'], motivo ? { queryParams: { motivo } } : {});
  }

  // Otra pestaña cambió la sesión: se toma lo que quedó guardado.
  sincronizar(): void {
    const token = localStorage.getItem(CLAVE_TOKEN);
    if (!token) {
      if (this._token()) {
        this._token.set(null);
        this._usuario.set(null);
        this.router.navigate(['/auth/login']);
      }
      return;
    }
    this._token.set(token);
    this._usuario.set(this._loadUsuario());
  }

  registrarActividad(): void {
    localStorage.setItem(CLAVE_ACTIVIDAD, String(Date.now()));
  }

  ultimaActividad(): number {
    return Number(localStorage.getItem(CLAVE_ACTIVIDAD)) || 0;
  }

  inactivoDemasiado(ahora = Date.now()): boolean {
    return ahora - this.ultimaActividad() >= INACTIVIDAD_MS;
  }

  tienePermiso(modulo: string): boolean {
    const rol = this.rol();
    if (!rol) return false;
    return ROL_PERMISOS[rol]?.includes(modulo) ?? false;
  }

  private _guardarSesion(token: string, usuario: Usuario): void {
    localStorage.setItem(CLAVE_TOKEN, token);
    localStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
    this._token.set(token);
    this._usuario.set(usuario);
  }

  private _limpiarSesion(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    this._token.set(null);
    this._usuario.set(null);
  }

  private _loadUsuario(): Usuario | null {
    try {
      const raw = localStorage.getItem(CLAVE_USUARIO);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

// Lee la fecha de emisión y de vencimiento del token (no valida la firma; eso lo hace el backend).
export function datosToken(token: string): { iat: number; exp: number } | null {
  try {
    const parte = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(atob(parte));
    return typeof p.exp === 'number' ? { iat: Number(p.iat) || 0, exp: p.exp } : null;
  } catch {
    return null;
  }
}

export function tokenVencido(token: string, ahora = Date.now()): boolean {
  const d = datosToken(token);
  return !d || d.exp * 1000 <= ahora;
}
