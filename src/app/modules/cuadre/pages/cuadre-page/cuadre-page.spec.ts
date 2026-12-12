import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { describe, expect, it } from 'vitest';
import { CuadrePage } from './cuadre-page';
import { AuthService } from '../../../../core/services/auth';
import { CuadreDetalle } from '../../../../core/services/cuadres';

const detalle = (extra: Partial<CuadreDetalle> = {}, bloqueos: string[] = []): CuadreDetalle => ({
  id: 'c1', asignacionId: 'a1', estado: 'borrador', periodoInicio: '2026-12-01', periodoFin: '2026-12-10',
  totalAsignadoQ: 1000, totalGastadoQ: 100, saldoQ: 900, generadoEn: '', enviadoEn: null, revisadoEn: null,
  historial: [], observaciones: null,
  resultado: {
    escuela: { nombre: 'EORM', codigoMineduc: '08-01', municipio: '', departamento: '' },
    periodo: { inicio: '2026-12-01', fin: '2026-12-10', diasEfectivos: 8 }, estudiantes: 100,
    totales: { asignadoQ: 1000, planificadoQ: 500, gastadoQ: 100, porVerificarQ: 0, rechazadoQ: 0, saldoQ: 900, ejecucionPct: 10 },
    conteo: { verificadas: 1, porVerificar: 0, rechazadas: 0, sinNumeroFactura: 0, sinArchivoFactura: 0 },
    facturas: [], proveedores: [], alimentos: [], inventario: [],
    agriculturaFamiliar: { porcentaje: 0, minimo: 50, cumple: false, familiarQ: 0, totalQ: 100 },
    alertas: [], bloqueos,
  },
  ...extra,
});

function crear(rol: string) {
  TestBed.configureTestingModule({
    imports: [CuadrePage],
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations(),
      { provide: AuthService, useValue: { rol: () => rol, tienePermiso: () => true } },
    ],
  });
  const pagina = TestBed.createComponent(CuadrePage).componentInstance;
  return { pagina, http: TestBed.inject(HttpTestingController) };
}

describe('CuadrePage', () => {
  it('solo el director cierra, y no con bloqueos', () => {
    const director = crear('director').pagina;
    director.detalle = detalle();
    expect(director.puedeCerrar).toBe(true);
    director.detalle = detalle({}, ['1 compra está por verificar']);
    expect(director.puedeCerrar).toBe(false);
    director.detalle = detalle({ estado: 'enviada' });
    expect(director.puedeCerrar).toBe(false);
    TestBed.resetTestingModule();

    const secretaria = crear('secretaria_opf').pagina;
    secretaria.detalle = detalle();
    expect(secretaria.puedeCerrar).toBe(false);
    expect(secretaria.esOpf).toBe(true);
  });

  it('la técnico revisa solo lo enviado', () => {
    const { pagina } = crear('tecnico_mineduc');
    pagina.detalle = detalle();
    expect(pagina.puedeRevisar).toBe(false);
    pagina.detalle = detalle({ estado: 'enviada' });
    expect(pagina.puedeRevisar).toBe(true);
  });

  it('pide observaciones de al menos 5 letras para devolver', () => {
    const { pagina, http } = crear('tecnico_mineduc');
    pagina.detalle = detalle({ estado: 'enviada' });
    pagina.observaciones = ' no ';
    pagina.devolver();
    http.expectNone(r => r.url.endsWith('/observar'));
    pagina.observaciones = '  Falta la factura del arroz ';
    pagina.devolver();
    const req = http.expectOne(r => r.url.endsWith('/cuadres/c1/observar'));
    expect(req.request.body).toEqual({ observaciones: 'Falta la factura del arroz' });
  });
});
