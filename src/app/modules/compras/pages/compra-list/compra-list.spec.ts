import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { describe, expect, it } from 'vitest';
import { CompraList } from './compra-list';

describe('CompraList: factura FEL', () => {
  function crear() {
    TestBed.configureTestingModule({
      imports: [CompraList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations()],
    });
    return TestBed.createComponent(CompraList).componentInstance;
  }

  it('llena la compra con lo leído y dice qué falta', () => {
    const lista = crear();
    lista.abrirRegistro();
    lista.aplicarFel({
      numeroFactura: 'A1B2-123', fechaCompra: '2027-02-03', proveedorId: null,
      autorizacion: 'UUID-1', vendedor: { nombre: 'Abarrotería La Esperanza', nit: '1234567K' },
      items: [
        { descripcion: 'Frijol negro', alimentoId: 'a1', cantidad: 25, unidad: 'lb', precioUnitarioQ: 7 },
        { descripcion: 'Azúcar', alimentoId: null, cantidad: 10, unidad: 'lb', precioUnitarioQ: 5 },
      ],
      faltan: ['Proveedor', 'El alimento de 1 renglón', 'Plan de compra'],
    });
    expect(lista.nueva.numeroFactura).toBe('A1B2-123');
    expect(lista.nueva.fechaCompra).toBe('2027-02-03');
    expect(lista.nueva.autorizacionFel).toBe('UUID-1');
    expect(lista.nueva.items).toEqual([
      { alimentoId: 'a1', cantidadComprada: 25, unidad: 'lb', precioUnitarioQ: 7 },
      { alimentoId: '', cantidadComprada: 10, unidad: 'lb', precioUnitarioQ: 5 },
    ]);
    expect(lista.total()).toBe(225);
    expect(lista.fel?.sinAlimento).toEqual(['Azúcar']);
    expect(lista.fel?.vendedor?.nombre).toBe('Abarrotería La Esperanza');

    // Elegir el plan después no borra los artículos de la factura.
    lista.planes = [{ id: 'p1', items: [] }];
    lista.nueva.planId = 'p1';
    lista.seleccionarPlan();
    expect(lista.nueva.items.length).toBe(2);

    lista.quitarFel();
    expect(lista.fel).toBeNull();
    expect(lista.nueva.items).toEqual([]);
  });
});

describe('CompraList: revisión', () => {
  function crear() {
    TestBed.configureTestingModule({
      imports: [CompraList],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideNoopAnimations()],
    });
    return TestBed.createComponent(CompraList).componentInstance;
  }
  const compra = (extra: Record<string, unknown> = {}) => ({
    id: 'c1', estado: 'registrada', registradoPorId: 'otra', numeroFactura: 'A-1', facturaAdjunta: true,
    proveedor: { nombre: 'Tienda', nit: '1234567' }, recibidoEn: '2026-12-10', recepcionConforme: true, ...extra,
  });

  it('dice qué falta antes de verificar', () => {
    const lista = crear();
    expect(lista.faltaParaVerificar(compra())).toBe('');
    expect(lista.faltaParaVerificar(compra({ facturaAdjunta: false, recibidoEn: null })))
      .toBe('Falta la factura, la recepción');
    expect(lista.faltaParaVerificar(compra({ proveedor: { nombre: 'x', nit: null }, recepcionConforme: false })))
      .toBe('Falta el NIT del proveedor, una recepción conforme');
  });

  it('pide observaciones cuando el producto no llegó bien', () => {
    const lista = crear();
    lista.abrirRecepcion(compra({ recepcionConforme: null }));
    expect(lista.recepcionValida()).toBe(true);
    lista.recepcion.conforme = false;
    expect(lista.recepcionValida()).toBe(false);
    lista.recepcion.observaciones = 'Faltaron 5 libras de frijol';
    expect(lista.recepcionValida()).toBe(true);
  });

  it('muestra el estado en palabras', () => {
    const lista = crear();
    expect(lista.estadoTexto('registrada')).toBe('Por revisar');
  });
});
