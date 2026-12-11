import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { MenusService } from '../../../../core/services/menus';
import { MontoNivel, Periodo, PlanificacionService, ResultadoConfirmacion, Sugerencia } from '../../../../core/services/planificacion';
import { NIVEL_LABELS } from '../../../../core/models/niveles';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';
import { LlenarIa } from '../../../../shared/components/ui/llenar-ia/llenar-ia';
import { LlenadoIa, aplicarCampos } from '../../../../core/services/ia';

type Pestana = 'asignar' | 'periodos' | 'montos';

@Component({
  selector: 'app-planificacion-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal, LlenarIa],
  templateUrl: './planificacion-page.html',
  styleUrls: ['./planificacion-page.scss'],
})
export class PlanificacionPage implements OnInit {
  pestana: Pestana = 'asignar';
  error = '';
  aviso = '';
  readonly nivelLabels = NIVEL_LABELS as Record<string, string>;

  // Asignar escuelas
  menus: any[] = [];
  periodos: Periodo[] = [];
  menuId = '';
  periodoId = '';
  renglones = '';
  buscando = false;
  sugerencia: Sugerencia | null = null;
  marcadas = new Set<string>();
  pidiendoConfirmacion = false;
  confirmando = false;
  resultado: ResultadoConfirmacion | null = null;
  asignaciones: any[] = [];

  // Periodos
  cargandoPeriodos = true;
  periodoForm: { id?: string; anio: number; nombre: string; fechaInicio: string; fechaFin: string; diasEfectivos: number | null; minimoAgriculturaFamiliar: number | null } | null = null;
  guardandoPeriodo = false;

  // Montos
  montos: (MontoNivel & { valor: number })[] = [];
  guardandoMonto = '';

  constructor(
    private svc: PlanificacionService,
    private menusSvc: MenusService,
    private cdr: ChangeDetectorRef,
  ) { }

  ngOnInit(): void {
    this.cargarPeriodos();
    this.cargarMontos();
    this.menusSvc.getAll().subscribe({
      next: r => {
        this.menus = (r.data ?? []).filter(m => m.estado === 'publicado' || m.estado === 'vigente');
        this.cdr.markForCheck();
      },
    });
  }

  mostrarError(error: any, texto: string): void {
    this.error = error?.error?.mensaje ?? texto;
    this.cdr.markForCheck();
  }

  // ---------- Asignar escuelas ----------

  get renglonesValidos(): boolean {
    return !this.renglones.trim() || /^\d{3}(\s*,\s*\d{3})*$/.test(this.renglones.trim());
  }

  buscar(): void {
    if (!this.menuId || !this.periodoId || !this.renglonesValidos) return;
    this.error = '';
    this.resultado = null;
    this.buscando = true;
    const renglones = this.renglones.replace(/\s/g, '');
    this.svc.sugerencia(this.menuId, this.periodoId, renglones).pipe(finalize(() => {
      this.buscando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => {
        this.sugerencia = r.data;
        this.marcadas = new Set(r.data.sugeridas.filter(s => !s.yaAsignada).map(s => s.escuela.id));
      },
      error: e => this.mostrarError(e, 'No se pudieron buscar las escuelas'),
    });
    this.cargarAsignaciones();
  }

  alternar(id: string, marcada: boolean): void {
    if (marcada) this.marcadas.add(id); else this.marcadas.delete(id);
  }

  marcarTodas(marcar: boolean): void {
    this.marcadas = new Set(marcar ? (this.sugerencia?.sugeridas ?? []).filter(s => !s.yaAsignada).map(s => s.escuela.id) : []);
  }

  get totalMarcadoQ(): number {
    return (this.sugerencia?.sugeridas ?? []).filter(s => this.marcadas.has(s.escuela.id)).reduce((t, s) => t + s.montoQ, 0);
  }

  get mensajeConfirmacion(): string {
    const total = this.totalMarcadoQ.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `Se asignará el menú a ${this.marcadas.size} escuela(s) por un total de Q ${total}. Podrás ver cada asignación abajo.`;
  }

  confirmar(): void {
    if (!this.marcadas.size || this.confirmando) return;
    this.confirmando = true;
    this.svc.confirmar(this.menuId, this.periodoId, [...this.marcadas]).pipe(finalize(() => {
      this.confirmando = false;
      this.pidiendoConfirmacion = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => { this.resultado = r.data; this.buscar(); },
      error: e => this.mostrarError(e, 'No se pudieron crear las asignaciones'),
    });
  }

  cargarAsignaciones(): void {
    if (!this.periodoId) return;
    this.svc.asignaciones(this.periodoId).subscribe({
      next: r => { this.asignaciones = r.data ?? []; this.cdr.markForCheck(); },
    });
  }

  nombreNivel(nivel: string): string {
    return this.nivelLabels[nivel] ?? nivel;
  }

  nivelesTexto(niveles: string[]): string {
    return niveles.map(n => this.nombreNivel(n)).join(', ');
  }

  // ---------- Periodos ----------

  cargarPeriodos(): void {
    this.cargandoPeriodos = true;
    this.svc.periodos().pipe(finalize(() => {
      this.cargandoPeriodos = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => { this.periodos = r.data ?? []; },
      error: e => this.mostrarError(e, 'No se pudieron cargar los periodos'),
    });
  }

  nuevoPeriodo(): void {
    this.periodoForm = { anio: new Date().getFullYear(), nombre: '', fechaInicio: '', fechaFin: '', diasEfectivos: null, minimoAgriculturaFamiliar: 50 };
  }

  editarPeriodo(p: Periodo): void {
    this.periodoForm = { id: p.id, anio: p.anio, nombre: p.nombre, fechaInicio: p.fechaInicio, fechaFin: p.fechaFin, diasEfectivos: p.diasEfectivos, minimoAgriculturaFamiliar: p.minimoAgriculturaFamiliar ?? 50 };
  }

  get periodoValido(): boolean {
    const f = this.periodoForm;
    return !!f && f.nombre.trim().length >= 2 && !!f.fechaInicio && !!f.fechaFin && f.fechaFin >= f.fechaInicio
      && !!f.diasEfectivos && f.diasEfectivos >= 1 && f.diasEfectivos <= 366
      && f.minimoAgriculturaFamiliar != null && f.minimoAgriculturaFamiliar >= 0 && f.minimoAgriculturaFamiliar <= 100;
  }

  guardarPeriodo(): void {
    const f = this.periodoForm;
    if (!f || !this.periodoValido) return;
    const datos = { nombre: f.nombre.trim(), fechaInicio: f.fechaInicio, fechaFin: f.fechaFin, diasEfectivos: Number(f.diasEfectivos), minimoAgriculturaFamiliar: Math.round(Number(f.minimoAgriculturaFamiliar)) };
    const req = f.id
      ? this.svc.actualizarPeriodo(f.id, datos)
      : this.svc.crearPeriodo({ ...datos, anio: Number(f.anio) });
    this.guardandoPeriodo = true;
    req.pipe(finalize(() => {
      this.guardandoPeriodo = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.periodoForm = null; this.cargarPeriodos(); },
      error: e => this.mostrarError(e, 'No se pudo guardar el periodo'),
    });
  }

  alternarActivo(p: Periodo): void {
    this.svc.actualizarPeriodo(p.id, { activo: !p.activo }).subscribe({
      next: () => this.cargarPeriodos(),
      error: e => this.mostrarError(e, 'No se pudo cambiar el periodo'),
    });
  }

  // ---------- Montos ----------

  cargarMontos(): void {
    this.svc.montos().subscribe({
      next: r => {
        this.montos = (r.data ?? []).map(m => ({ ...m, valor: Number(m.montoDiarioQ) }));
        this.cdr.markForCheck();
      },
      error: e => this.mostrarError(e, 'No se pudieron cargar los montos'),
    });
  }

  guardarMonto(m: MontoNivel & { valor: number }): void {
    if (!(m.valor >= 0)) return;
    this.guardandoMonto = m.nivel;
    this.aviso = '';
    this.svc.actualizarMonto(m.nivel, Number(m.valor)).pipe(finalize(() => {
      this.guardandoMonto = '';
      this.cdr.markForCheck();
    })).subscribe({
      next: r => {
        m.montoDiarioQ = r.data.montoDiarioQ;
        this.aviso = `Monto de ${this.nombreNivel(m.nivel)} guardado.`;
      },
      error: e => this.mostrarError(e, 'No se pudo guardar el monto'),
    });
  }

  cambiado(m: MontoNivel & { valor: number }): boolean {
    return Number(m.montoDiarioQ) !== Number(m.valor);
  }

  // ---------- Llenado con IA ----------

  aplicarIaPeriodo(campos: LlenadoIa['campos']): void {
    if (!this.periodoForm) return;
    aplicarCampos(this.periodoForm, campos);
    const anio = Number(String(campos['fechaInicio'] ?? '').slice(0, 4));
    if (!this.periodoForm.id && anio >= 2020) this.periodoForm.anio = anio;
    this.cdr.markForCheck();
  }

  /** Pone en cada nivel el monto leído; la técnico revisa y guarda cada uno. */
  aplicarIaMontos(campos: LlenadoIa['campos']): void {
    for (const m of this.montos) {
      const valor = campos[m.nivel];
      if (typeof valor === 'number') m.valor = valor;
    }
    this.cdr.markForCheck();
  }
}
