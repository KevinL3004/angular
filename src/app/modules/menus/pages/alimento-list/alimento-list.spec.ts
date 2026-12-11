import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AlimentoList } from './alimento-list';
import { MenusService } from '../../../../core/services/menus';
import { AuthService } from '../../../../core/services/auth';

registerLocaleData(localeEs, 'es');
const respuesta = <T>(data: T) => of({ status: 200, respuesta: 'success' as const, mensaje: '', data });
const arroz = { id: 'a1', nombre: 'Arroz', grupo: 'cereales', unidadInventario: 'lb', precioRefQ: null, tipoCompra: 'no_perecedero', origenCompra: 'procesado', diasVidaUtil: null };

function montar(rol: string) {
  const svc = { getAlimentos: () => respuesta([arroz]), actualizarAlimento: vi.fn(() => respuesta(arroz)) };
  TestBed.configureTestingModule({
    imports: [AlimentoList],
    providers: [provideRouter([]), { provide: MenusService, useValue: svc }, { provide: AuthService, useValue: { rol: () => rol } }],
  });
  const f = TestBed.createComponent(AlimentoList);
  f.detectChanges();
  return { f, svc, el: f.nativeElement as HTMLElement };
}

describe('AlimentoList', () => {
  it('la técnico pasa un precio por quintal a precio por libra y guarda solo los campos de compra', () => {
    const { f, svc, el } = montar('tecnico_mineduc');
    expect(el.textContent).toContain('sin precio de referencia');
    const c = f.componentInstance;
    c.abrirEdicion(arroz);
    c.usarPresentacion(c.presentacionesMaga[0]);
    c.maga.precio = 425;
    expect(c.precioDesdeMaga).toBe(4.25);
    c.aplicarMaga();
    c.guardarEdicion();
    const [id, datos] = svc.actualizarAlimento.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(id).toBe('a1');
    expect(datos['precioRefQ']).toBe(4.25);
    expect(datos['precioRefFuente']).toBe('MAGA, precios mayoristas');
    expect(datos['diasVidaUtil']).toBeNull();
    expect('nombre' in datos).toBe(false);
  });

  it('otros roles no ven el botón de precio', () => {
    const { el } = montar('director');
    expect(el.querySelector('button[aria-label^="Editar precio"]')).toBeNull();
  });
});
