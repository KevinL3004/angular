import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LlenarIa } from './llenar-ia';

function crear(configurada: boolean) {
  localStorage.clear();
  TestBed.configureTestingModule({
    imports: [LlenarIa],
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const fixture = TestBed.createComponent(LlenarIa);
  fixture.componentRef.setInput('formulario', 'periodo');
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(r => r.url.endsWith('/ia/formularios')).flush({
    data: { configurada, formularios: [{ clave: 'periodo', titulo: 'Periodo', documento: 'circular del Mineduc' }] },
  });
  fixture.detectChanges();
  return { fixture, http, el: fixture.nativeElement as HTMLElement };
}

describe('LlenarIa', () => {
  it('no muestra nada si la IA no está activa en el servidor', () => {
    const { el } = crear(false);
    expect(el.textContent?.trim()).toBe('');
  });

  it('ofrece subir documento o llenar a mano, y lista lo que falta', () => {
    const { fixture, http, el } = crear(true);
    expect(el.textContent).toContain('Subir documento');
    expect(el.textContent).toContain('Llenar a mano');

    let recibido: unknown;
    fixture.componentInstance.llenado.subscribe(c => (recibido = c));
    const input = el.querySelector('input[type=file]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [new File(['%PDF'], 'circular.pdf', { type: 'application/pdf' })] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Leyendo circular.pdf');

    http.expectOne(r => r.url.endsWith('/ia/formularios/periodo')).flush({
      mensaje: 'La IA llenó 3 de 5 campos; revísalos antes de guardar',
      data: { campos: { nombre: 'Primer desembolso' }, faltan: ['Días efectivos'] },
    });
    fixture.detectChanges();
    expect(recibido).toEqual({ nombre: 'Primer desembolso' });
    expect(el.textContent).toContain('Completa a mano: Días efectivos');
  });

  it('Llenar a mano cierra la caja y deja volver a usar un documento', () => {
    const { fixture, el } = crear(true);
    (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('Llenar a mano')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.textContent).not.toContain('Subir documento');
    expect(el.textContent).toContain('Llenar con un documento');
  });
});
