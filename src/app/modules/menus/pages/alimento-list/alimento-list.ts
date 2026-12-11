import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RouterModule } from '@angular/router';
import { finalize } from 'rxjs';
import { MenusService } from '../../../../core/services/menus';
import { AuthService } from '../../../../core/services/auth';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';
import { LlenarIa } from '../../../../shared/components/ui/llenar-ia/llenar-ia';
import { LlenadoIa, aplicarCampos } from '../../../../core/services/ia';

@Component({
  selector: 'app-alimento-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal, LlenarIa],
  templateUrl: './alimento-list.html',
  styleUrls: ['./alimento-list.scss'],
})
export class AlimentoList implements OnInit {
  alimentos: any[] = [];
  loading = true;
  error = '';
  filtro = '';
  showModal = false;
  guardando = false;
  mensajeModal: { title: string; message: string } | null = null;
  puedeCrear = false;
  puedeEditar = false;
  editando: {
    id: string; nombre: string; grupo: string; unidadInventario: string;
    precioRefQ: number | null; precioRefFuente: string; precioRefFecha: string; precioRefZona: string;
    tipoCompra: string; origenCompra: string; diasVidaUtil: number | null;
  } | null = null;
  // Ayuda para pasar un precio de mayoreo de MAGA (quintal, caja…) a la unidad de compra.
  maga = { precio: null as number | null, cantidad: null as number | null };
  readonly presentacionesMaga = [
    { label: 'Quintal', cantidad: 100, unidad: 'lb' },
    { label: 'Arroba', cantidad: 25, unidad: 'lb' },
    { label: 'Saco 50 kg', cantidad: 110.23, unidad: 'lb' },
    { label: 'Ciento', cantidad: 100, unidad: 'unidad' },
    { label: 'Docena', cantidad: 12, unidad: 'unidad' },
  ];

  nuevo = {
    nombre: '', grupo: 'cereales', kcalPor100g: 0,
    proteinaG: 0, carbohidratosG: 0, grasasG: 0,
    precioRefQ: null as number | null,
    precioRefFuente: '', precioRefFecha: '', precioRefZona: '',
    tipoCompra: 'por_definir', origenCompra: 'por_definir', diasVidaUtil: null as number | null,
    unidadInventario: 'lb',
  };

  grupos = [
    'leguminosas', 'cereales', 'lacteos', 'carnes',
    'frutas', 'verduras', 'grasas_aceites', 'bebidas', 'otros',
  ];
  readonly tiposCompra = [
    { value: 'por_definir', label: 'Por definir' },
    { value: 'perecedero', label: 'Perecedero' },
    { value: 'no_perecedero', label: 'No perecedero' },
  ];
  readonly origenesCompra = [
    { value: 'por_definir', label: 'Por confirmar' },
    { value: 'agricultura_familiar', label: 'Agricultura familiar' },
    { value: 'procesado', label: 'Procesado' },
  ];

  constructor(
    private svc: MenusService,
    private auth: AuthService,
    private cdr: ChangeDetectorRef,
  ) {
    const rol = this.auth.rol();
    this.puedeCrear = rol === 'tecnico_mineduc' || rol === 'director';
    this.puedeEditar = rol === 'tecnico_mineduc';
  }

  get sinPrecio(): number {
    return this.alimentos.filter(a => a.precioRefQ == null).length;
  }

  etiqueta(lista: { value: string; label: string }[], valor: string): string {
    return lista.find(x => x.value === valor)?.label ?? 'Por definir';
  }

  abrirEdicion(a: any): void {
    this.editando = {
      id: a.id, nombre: a.nombre, grupo: a.grupo, unidadInventario: a.unidadInventario ?? 'lb',
      precioRefQ: a.precioRefQ == null ? null : Number(a.precioRefQ),
      precioRefFuente: a.precioRefFuente ?? '', precioRefFecha: a.precioRefFecha ?? '', precioRefZona: a.precioRefZona ?? '',
      tipoCompra: a.tipoCompra ?? 'por_definir', origenCompra: a.origenCompra ?? 'por_definir',
      diasVidaUtil: a.diasVidaUtil ?? null,
    };
    this.maga = { precio: null, cantidad: null };
  }

  usarPresentacion(p: { cantidad: number; unidad: string }): void {
    if (!this.editando) return;
    this.maga.cantidad = p.cantidad;
    this.editando.unidadInventario = p.unidad;
  }

  get precioDesdeMaga(): number | null {
    const { precio, cantidad } = this.maga;
    if (!(Number(precio) > 0) || !(Number(cantidad) > 0)) return null;
    return Math.round((Number(precio) / Number(cantidad)) * 100) / 100;
  }

  aplicarMaga(): void {
    if (!this.editando || this.precioDesdeMaga == null) return;
    this.editando.precioRefQ = this.precioDesdeMaga;
    if (!this.editando.precioRefFuente) this.editando.precioRefFuente = 'MAGA, precios mayoristas';
    if (!this.editando.precioRefZona) this.editando.precioRefZona = 'La Terminal, zona 4, Guatemala';
  }

  guardarEdicion(): void {
    if (!this.editando) return;
    const e = this.editando;
    const texto = (v: string) => v.trim() || null;
    this.guardando = true;
    this.svc.actualizarAlimento(e.id, {
      grupo: e.grupo,
      unidadInventario: e.unidadInventario.trim() || 'lb',
      precioRefQ: Number(e.precioRefQ) > 0 ? Number(e.precioRefQ) : null,
      precioRefFuente: texto(e.precioRefFuente),
      precioRefFecha: texto(e.precioRefFecha),
      precioRefZona: texto(e.precioRefZona),
      tipoCompra: e.tipoCompra,
      origenCompra: e.origenCompra,
      diasVidaUtil: Number(e.diasVidaUtil) >= 1 ? Math.round(Number(e.diasVidaUtil)) : null,
    }).pipe(finalize(() => { this.guardando = false; this.cdr.markForCheck(); })).subscribe({
      next: () => { this.editando = null; this.cargar(); },
      error: err => { this.mensajeModal = { title: 'No se pudo guardar', message: err?.error?.mensaje ?? 'Revisa los datos del alimento.' }; },
    });
  }

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.loading = true;
    this.svc.getAlimentos().pipe(
      finalize(() => { this.loading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: r => { this.alimentos = r.data ?? []; },
      error: () => { this.error = 'No se pudieron cargar los alimentos'; },
    });
  }

  get alimentosFiltrados() {
    if (!this.filtro) return this.alimentos;
    const q = this.filtro.toLowerCase();
    return this.alimentos.filter(a =>
      a.nombre.toLowerCase().includes(q) ||
      a.grupo.toLowerCase().includes(q)
    );
  }

  aplicarIa(campos: LlenadoIa['campos']): void {
    aplicarCampos(this.nuevo, campos);
    this.cdr.markForCheck();
  }

  guardar(): void {
    if (!this.nuevo.nombre) return;
    this.guardando = true;
    this.svc.crearAlimento(this.nuevo).pipe(
      finalize(() => { this.guardando = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: () => {
        this.showModal = false;
        this.nuevo = {
          nombre: '', grupo: 'cereales', kcalPor100g: 0,
          proteinaG: 0, carbohidratosG: 0, grasasG: 0,
          precioRefQ: null, precioRefFuente: '', precioRefFecha: '', precioRefZona: '',
          tipoCompra: 'por_definir', origenCompra: 'por_definir', diasVidaUtil: null,
          unidadInventario: 'lb',
        };
        this.cargar();
      },
      error: e => { this.mensajeModal = { title: 'No se pudo guardar el alimento', message: e?.error?.mensaje ?? 'Ocurrió un error al guardar el alimento.' }; },
    });
  }
}