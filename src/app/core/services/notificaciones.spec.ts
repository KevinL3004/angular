import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { NotificacionesService, enlaceInterno } from './notificaciones';

describe('NotificacionesService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('sólo deja abrir rutas internas', () => {
    expect(enlaceInterno('/compras/realizadas')).toBe('/compras/realizadas');
    expect(enlaceInterno('https://otro.sitio')).toBeNull();
    expect(enlaceInterno('//otro.sitio')).toBeNull();
    expect(enlaceInterno('//otro')).toBeNull();
    expect(enlaceInterno('javascript:alert(1)')).toBeNull();
    expect(enlaceInterno('')).toBeNull();
  });

  it('lleva la cuenta de avisos sin leer', () => {
    const avisos = TestBed.inject(NotificacionesService);
    const http = TestBed.inject(HttpTestingController);

    avisos.listar().subscribe();
    http.expectOne(r => r.url.endsWith('/notificaciones')).flush({ data: { noLeidas: 3, avisos: [] } });
    expect(avisos.noLeidas()).toBe(3);

    avisos.marcarLeida('a1').subscribe();
    const req = http.expectOne(r => r.url.endsWith('/notificaciones/a1/leida'));
    expect(req.request.method).toBe('PATCH');
    req.flush({ data: null });
    expect(avisos.noLeidas()).toBe(2);

    avisos.marcarTodas().subscribe();
    http.expectOne(r => r.url.endsWith('/notificaciones/leidas')).flush({ data: null });
    expect(avisos.noLeidas()).toBe(0);
    http.verify();
  });

  it('guarda si la persona quiere avisos por correo', () => {
    const avisos = TestBed.inject(NotificacionesService);
    const http = TestBed.inject(HttpTestingController);
    avisos.cambiarPreferencias(false).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/notificaciones/preferencias'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ avisosCorreo: false });
    req.flush({ data: { avisosCorreo: false } });
    http.verify();
  });
});
