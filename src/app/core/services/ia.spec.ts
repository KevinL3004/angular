import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { IaService, aplicarCampos } from './ia';

describe('IaService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
  });

  it('copia sólo los campos que el formulario tiene', () => {
    const form = { nombre: '', diasEfectivos: null as number | null };
    aplicarCampos(form, { nombre: 'Primer desembolso', diasEfectivos: 45, otro: 'x' });
    expect(form).toEqual({ nombre: 'Primer desembolso', diasEfectivos: 45 });
  });

  it('envía el documento como archivo y pregunta una sola vez qué formularios hay', () => {
    const ia = TestBed.inject(IaService);
    const http = TestBed.inject(HttpTestingController);
    ia.disponibles().subscribe();
    ia.disponibles().subscribe();
    http.expectOne(r => r.url.endsWith('/ia/formularios')).flush({ data: { configurada: true, formularios: [] } });

    const archivo = new File(['%PDF'], 'circular.pdf', { type: 'application/pdf' });
    ia.llenar('periodo', archivo).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/ia/formularios/periodo'));
    expect(req.request.method).toBe('POST');
    expect((req.request.body as FormData).get('documento')).toBeInstanceOf(File);
    req.flush({ data: { campos: {}, faltan: [] } });
    http.verify();
  });
});
