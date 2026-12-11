import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PlanOpf } from './plan-opf';
import { PlanesService, DetallePlan } from '../../../../core/services/planes';
import { AuthService } from '../../../../core/services/auth';
import fixture from './plan-opf.fixture.json';

registerLocaleData(localeEs, 'es');
const detalle = fixture as unknown as DetallePlan;
const respuesta = <T>(data: T) => of({ status: 200, respuesta: 'success' as const, mensaje: '', data });

function montar(rol: string) {
  const svc = {
    escuelas: () => respuesta([{ id: 'e1', nombre: 'EORM Prueba', municipio: 'Totonicapán', departamento: 'Totonicapán' }]),
    listar: () => respuesta([{ grupos: ['Primaria'], asignacion: { ...detalle.asignacion, estado: 'pendiente', inscritos: 120 }, plan: { id: detalle.plan.id, estado: 'borrador', costoEstimadoQ: 6900 } }]),
    detalle: () => respuesta(detalle),
    actualizarItem: vi.fn(() => respuesta(detalle)),
    cambiarDias: vi.fn(() => respuesta(detalle)),
  };
  TestBed.configureTestingModule({
    imports: [PlanOpf],
    providers: [
      { provide: PlanesService, useValue: svc },
      { provide: AuthService, useValue: { rol: () => rol } },
    ],
  });
  const f = TestBed.createComponent(PlanOpf);
  f.detectChanges();
  return { f, svc, el: f.nativeElement as HTMLElement };
}

describe('PlanOpf', () => {
  it('lista la asignación y abre el plan con sus compras', () => {
    const { f, el } = montar('secretaria_opf');
    expect(el.textContent).toContain('Ver plan');
    f.componentInstance.abrir(f.componentInstance.asignaciones[0]);
    f.detectChanges();
    expect(el.querySelectorAll('tbody tr').length).toBe(4);
    expect(el.textContent).toContain('Confirmar plan');
    expect(el.textContent).toContain('60 %');
  });

  it('no manda precios vacíos ni en cero', () => {
    const { f, svc } = montar('secretaria_opf');
    f.componentInstance.abrir(f.componentInstance.asignaciones[0]);
    const item = detalle.items[0];
    f.componentInstance.guardarItem(item, { precioUnitarioQ: 0 });
    expect(svc.actualizarItem).not.toHaveBeenCalled();
    f.componentInstance.guardarItem(item, { precioUnitarioQ: 4.5 });
    expect(svc.actualizarItem).toHaveBeenCalledWith(detalle.plan.id, item.id, { precioUnitarioQ: 4.5 });
  });

  it('la técnico solo ve el plan, sin campos para editar', () => {
    const { f, el } = montar('tecnico_mineduc');
    f.componentInstance.abrir(f.componentInstance.asignaciones[0]);
    f.detectChanges();
    expect(el.querySelectorAll('tbody input').length).toBe(0);
    expect(el.textContent).not.toContain('Confirmar plan');
  });
});
