import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService, CLAVE_ACTIVIDAD, INACTIVIDAD_MS } from './auth';
import { SesionService } from './sesion';

function token(iatSeg: number, durSeg = 900): string {
  const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, '');
  return `${b({ alg: 'HS256' })}.${b({ sub: 'u1', iat: iatSeg, exp: iatSeg + durSeg })}.firma`;
}

function montar() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  const router = TestBed.inject(Router);
  vi.spyOn(router, 'navigate').mockResolvedValue(true);
  return { auth: TestBed.inject(AuthService), sesion: TestBed.inject(SesionService), http: TestBed.inject(HttpTestingController), router };
}

describe('Sesión', () => {
  beforeEach(() => localStorage.clear());

  it('al abrir, descarta una sesión sin uso por 15 minutos', () => {
    const ahora = Date.now();
    localStorage.setItem('access_token', token(Math.floor(ahora / 1000)));
    localStorage.setItem('usuario', '{"id":"u1"}');
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - INACTIVIDAD_MS - 1000));
    const { auth } = montar();
    expect(auth.loggedIn()).toBe(false);
    expect(localStorage.getItem('access_token')).toBeNull();
  });

  it('cierra por inactividad y manda al login con el motivo', () => {
    const ahora = Date.now();
    localStorage.setItem('access_token', token(Math.floor(ahora / 1000)));
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
    const { auth, sesion, router } = montar();
    expect(auth.loggedIn()).toBe(true);
    sesion.revisar(ahora + INACTIVIDAD_MS);
    expect(auth.loggedIn()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { motivo: 'inactividad' } });
  });

  it('renueva el token cuando tiene más de 5 minutos y la persona está trabajando', () => {
    const ahora = Date.now();
    localStorage.setItem('access_token', token(Math.floor(ahora / 1000) - 6 * 60));
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - 30_000));
    const { auth, sesion, http } = montar();
    sesion.revisar(ahora);
    const req = http.expectOne(r => r.url.endsWith('/auth/renovar'));
    req.flush({ status: 200, respuesta: 'success', mensaje: '', data: { access_token: 'nuevo' } });
    expect(auth.token()).toBe('nuevo');
  });

  it('no renueva si la persona no ha hecho nada en 5 minutos', () => {
    const ahora = Date.now();
    localStorage.setItem('access_token', token(Math.floor(ahora / 1000) - 6 * 60));
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - 6 * 60_000));
    const { sesion, http } = montar();
    sesion.revisar(ahora);
    http.expectNone(r => r.url.endsWith('/auth/renovar'));
  });
});
