import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/services/auth';
import {
  AsignacionConPlan, CambioItem, DetallePlan, EscuelaPlan, ItemPlan, PlanesService, ProveedorPlan,
} from '../../../../core/services/planes';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';

type Pestana = 'compras' | 'dias' | 'semanas';

const OPF = ['director', 'docente_encargado', 'secretaria_opf'];
const DIAS_SEMANA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

// Plan de compras de la OPF: el sistema lo arma con el menú, los días y los estudiantes;
// la OPF revisa, pone precios de su cotización y proveedores, y lo confirma.
@Component({
  selector: 'app-plan-opf',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal],
  templateUrl: './plan-opf.html',
  styleUrls: ['./plan-opf.scss'],
})
export class PlanOpf implements OnInit {
  escuelas: EscuelaPlan[] = [];
  escuelaId = '';
  asignaciones: AsignacionConPlan[] = [];
  grupoElegido: Record<string, string> = {};
  cargando = true;
  error = '';

  detalle: DetallePlan | null = null;
  abriendo = '';
  pestana: Pestana = 'compras';
  guardandoItem = '';
  diasEditados: { fecha: string; opcionCodigo: string }[] = [];
  guardandoDias = false;
  pidiendoConfirmacion = false;
  confirmando = false;
  regenerar: AsignacionConPlan | null = null;
  esOpf = false;

  constructor(private svc: PlanesService, private auth: AuthService, private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.esOpf = OPF.includes(this.auth.rol() ?? '');
    this.svc.escuelas().subscribe({
      next: r => {
        this.escuelas = r.data ?? [];
        if (this.escuelas.length) {
          this.escuelaId = this.escuelas[0].id;
          this.cargar();
        } else {
          this.cargando = false;
        }
        this.cdr.markForCheck();
      },
      error: e => this.fallo(e, 'No se pudieron cargar tus escuelas'),
    });
  }

  cargar(): void {
    if (!this.escuelaId) return;
    this.cargando = true;
    this.detalle = null;
    this.svc.listar(this.escuelaId).pipe(finalize(() => { this.cargando = false; this.cdr.markForCheck(); })).subscribe({
      next: r => {
        this.asignaciones = r.data ?? [];
        for (const a of this.asignaciones) {
          if (a.grupos.length === 1) this.grupoElegido[a.asignacion.id] = a.grupos[0];
        }
      },
      error: e => this.fallo(e, 'No se pudieron cargar las asignaciones'),
    });
  }

  // ── Abrir, generar y volver a generar ──
  abrir(fila: AsignacionConPlan): void {
    if (!fila.plan) return;
    this.abriendo = fila.asignacion.id;
    this.svc.detalle(fila.plan.id).pipe(finalize(() => { this.abriendo = ''; this.cdr.markForCheck(); }))
      .subscribe({ next: r => this.mostrar(r.data), error: e => this.fallo(e, 'No se pudo abrir el plan') });
  }

  pedirGenerar(fila: AsignacionConPlan): void {
    if (fila.plan) this.regenerar = fila;
    else this.generar(fila);
  }

  generar(fila: AsignacionConPlan): void {
    this.regenerar = null;
    const grupo = this.grupoElegido[fila.asignacion.id];
    if (fila.grupos.length > 1 && !grupo) {
      this.error = 'Elige para qué grupo de estudiantes es el plan.';
      return;
    }
    this.abriendo = fila.asignacion.id;
    this.svc.generar(fila.asignacion.id, grupo).pipe(finalize(() => { this.abriendo = ''; this.cdr.markForCheck(); }))
      .subscribe({
        next: r => {
          fila.plan = { id: r.data.plan.id, estado: r.data.plan.estado, costoEstimadoQ: r.data.plan.costoEstimadoQ };
          this.mostrar(r.data);
        },
        error: e => this.fallo(e, 'No se pudo generar el plan'),
      });
  }

  cerrarPlan(): void {
    this.detalle = null;
    this.cargar();
  }

  // ── Compras ──
  guardarItem(item: ItemPlan, cambio: CambioItem): void {
    if (!this.detalle || !this.puedeEditar) return;
    if (cambio.precioUnitarioQ !== undefined && !(Number(cambio.precioUnitarioQ) > 0)) return;
    if (cambio.cantidadAComprar !== undefined && !(Number(cambio.cantidadAComprar) > 0)) return;
    this.guardandoItem = item.id;
    this.svc.actualizarItem(this.detalle.plan.id, item.id, cambio)
      .pipe(finalize(() => { this.guardandoItem = ''; this.cdr.markForCheck(); }))
      .subscribe({ next: r => this.mostrar(r.data), error: e => this.fallo(e, 'No se pudo guardar el cambio') });
  }

  usarReferencia(item: ItemPlan): void {
    if (item.precioReferencia.q != null) this.guardarItem(item, { precioUnitarioQ: item.precioReferencia.q });
  }

  otrosProveedores(item: ItemPlan): ProveedorPlan[] {
    const sugeridos = new Set(item.sugeridos.map(p => p.id));
    return (this.detalle?.proveedores ?? []).filter(p => !sugeridos.has(p.id));
  }

  // ── Días ──
  get diasCambiados(): boolean {
    return !!this.detalle && this.diasEditados.some((d, i) => d.opcionCodigo !== this.detalle!.dias[i]?.opcionCodigo);
  }

  guardarDias(): void {
    if (!this.detalle) return;
    this.guardandoDias = true;
    this.svc.cambiarDias(this.detalle.plan.id, this.diasEditados)
      .pipe(finalize(() => { this.guardandoDias = false; this.cdr.markForCheck(); }))
      .subscribe({ next: r => this.mostrar(r.data), error: e => this.fallo(e, 'No se pudieron guardar los días') });
  }

  deshacerDias(): void {
    this.diasEditados = (this.detalle?.dias ?? []).map(d => ({ ...d }));
  }

  // ── Confirmar ──
  confirmar(): void {
    if (!this.detalle) return;
    this.confirmando = true;
    this.svc.confirmar(this.detalle.plan.id).pipe(finalize(() => {
      this.confirmando = false;
      this.pidiendoConfirmacion = false;
      this.cdr.markForCheck();
    })).subscribe({ next: r => this.mostrar(r.data), error: e => this.fallo(e, 'No se pudo confirmar el plan') });
  }

  imprimir(): void {
    window.print();
  }

  // ── Ayudas para la vista ──
  get puedeEditar(): boolean {
    return this.esOpf && !!this.detalle?.plan.editable;
  }

  get costo(): number {
    return Number(this.detalle?.plan.costoEstimadoQ ?? 0);
  }

  get disponible(): number {
    return Number(this.detalle?.asignacion.montoTotalQ ?? 0) - this.costo;
  }

  get pctPresupuesto(): number {
    const monto = Number(this.detalle?.asignacion.montoTotalQ ?? 0);
    return monto > 0 ? Math.min(100, Math.round((this.costo / monto) * 100)) : 0;
  }

  get mensajeConfirmacion(): string {
    if (!this.detalle) return '';
    return `El plan suma Q ${this.costo.toFixed(2)} de Q ${Number(this.detalle.asignacion.montoTotalQ).toFixed(2)}. `
      + 'Después de confirmarlo ya no se puede cambiar.';
  }

  diaSemana(fecha: string): string {
    return DIAS_SEMANA[new Date(`${fecha}T12:00:00`).getDay()];
  }

  estadoTexto(estado: string): string {
    const m: Record<string, string> = { borrador: 'Borrador', optimizado: 'Borrador', aprobado: 'Confirmado', ejecutado: 'Ejecutado' };
    return m[estado] ?? estado;
  }

  estadoClase(estado: string): string {
    const m: Record<string, string> = { borrador: 'gray', optimizado: 'gray', aprobado: 'green', ejecutado: 'purple' };
    return m[estado] ?? 'gray';
  }

  origenTexto(origen: string): string {
    const m: Record<string, string> = { agricultura_familiar: 'Agric. familiar', procesado: 'Procesado' };
    return m[origen] ?? 'Sin clasificar';
  }

  trackItem(_: number, item: ItemPlan): string {
    return item.id;
  }

  private mostrar(detalle: DetallePlan): void {
    this.detalle = detalle;
    this.diasEditados = detalle.dias.map(d => ({ ...d }));
    this.error = '';
    this.cdr.markForCheck();
  }

  private fallo(e: any, porDefecto: string): void {
    this.error = e?.error?.mensaje ?? porDefecto;
    this.cargando = false;
    this.cdr.markForCheck();
  }
}
