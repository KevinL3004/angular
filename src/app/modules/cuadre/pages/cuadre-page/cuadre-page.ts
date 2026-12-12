import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Observable, finalize } from 'rxjs';
import { ApiResponse } from '../../../../core/models/api-response.model';
import {
  ArchivoCuadre, COLOR_ESTADO_CUADRE, CuadreDetalle, CuadreResumen, CuadresService, ETIQUETA_ESTADO_CUADRE,
  EstadoCuadre, PeriodoCuadre,
} from '../../../../core/services/cuadres';
import { PlanesService } from '../../../../core/services/planes';
import { AuthService } from '../../../../core/services/auth';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';

type Pestana = 'facturas' | 'proveedores' | 'alimentos' | 'inventario' | 'historial';

const OPF = ['director', 'docente_encargado', 'secretaria_opf'];

export const ETIQUETA_ALIMENTO: Record<string, { texto: string; color: string }> = {
  completo: { texto: 'Completo', color: 'green' },
  faltante: { texto: 'Faltó comprar', color: 'yellow' },
  de_mas: { texto: 'Se compró de más', color: 'blue' },
  fuera_de_plan: { texto: 'Fuera del plan', color: 'purple' },
  unidad_distinta: { texto: 'Otra unidad', color: 'red' },
};

@Component({
  selector: 'app-cuadre-page',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal],
  templateUrl: './cuadre-page.html',
  styleUrl: './cuadre-page.scss',
})
export class CuadrePage implements OnInit {
  escuelas: { id: string; nombre: string }[] = [];
  escuelaId = '';
  periodos: PeriodoCuadre[] = [];
  porRevisar: CuadreResumen[] = [];
  detalle: CuadreDetalle | null = null;
  pestana: Pestana = 'facturas';

  cargando = true;
  cargandoDetalle = false;
  error = '';
  aviso = '';
  procesando = false;
  descargando: ArchivoCuadre | null = null;

  confirmarCierre = false;
  confirmarAprobacion = false;
  observando = false;
  observaciones = '';

  readonly esTecnico: boolean;
  readonly esDirector: boolean;
  readonly esOpf: boolean;
  readonly etiquetaAlimento = ETIQUETA_ALIMENTO;
  readonly pestanas: { id: Pestana; texto: string }[] = [
    { id: 'facturas', texto: 'Facturas' },
    { id: 'proveedores', texto: 'Por proveedor' },
    { id: 'alimentos', texto: 'Alimentos' },
    { id: 'inventario', texto: 'Sobrantes' },
    { id: 'historial', texto: 'Historial' },
  ];

  constructor(
    private readonly servicio: CuadresService,
    private readonly planes: PlanesService,
    auth: AuthService,
    private readonly cdr: ChangeDetectorRef,
  ) {
    const rol = auth.rol() ?? '';
    this.esTecnico = rol === 'tecnico_mineduc';
    this.esDirector = rol === 'director';
    this.esOpf = OPF.includes(rol);
  }

  ngOnInit(): void {
    this.planes.escuelas().subscribe({
      next: r => {
        this.escuelas = r.data ?? [];
        this.escuelaId = this.escuelas[0]?.id ?? '';
        if (this.escuelaId) this.cargarPeriodos();
        else this.cargando = false;
        this.cdr.markForCheck();
      },
      error: e => this.fallo(e, 'No se pudieron cargar tus escuelas'),
    });
    if (this.esTecnico) this.cargarPorRevisar();
  }

  estado(e: EstadoCuadre): string { return ETIQUETA_ESTADO_CUADRE[e] ?? e; }
  color(e: EstadoCuadre): string { return COLOR_ESTADO_CUADRE[e] ?? 'gray'; }

  get abierto(): boolean {
    return !!this.detalle && (this.detalle.estado === 'borrador' || this.detalle.estado === 'observada');
  }
  get puedeCerrar(): boolean {
    return this.esDirector && this.abierto && !this.detalle!.resultado.bloqueos.length;
  }
  get puedeRevisar(): boolean {
    return this.esTecnico && this.detalle?.estado === 'enviada';
  }

  cambiarEscuela(): void {
    this.detalle = null;
    this.cargarPeriodos();
  }

  cargarPeriodos(): void {
    if (!this.escuelaId) return;
    this.cargando = true;
    this.error = '';
    this.servicio.porEscuela(this.escuelaId)
      .pipe(finalize(() => { this.cargando = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: r => { this.periodos = r.data ?? []; },
        error: e => this.fallo(e, 'No se pudieron cargar los periodos'),
      });
  }

  cargarPorRevisar(): void {
    this.servicio.listar('enviada').subscribe({
      next: r => { this.porRevisar = r.data ?? []; this.cdr.markForCheck(); },
      error: () => undefined,
    });
  }

  generar(p: PeriodoCuadre): void {
    this.accion(this.servicio.generar(p.asignacionId), () => this.cargarPeriodos());
  }

  ver(id: string): void {
    this.cargandoDetalle = true;
    this.aviso = '';
    this.error = '';
    this.servicio.detalle(id)
      .pipe(finalize(() => { this.cargandoDetalle = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: r => { this.mostrar(r.data); },
        error: e => this.fallo(e, 'No se pudo abrir el cuadre'),
      });
  }

  verDeLista(c: CuadreResumen): void {
    if (c.escuela && c.escuela.id !== this.escuelaId && this.escuelas.some(e => e.id === c.escuela!.id)) {
      this.escuelaId = c.escuela.id;
      this.cargarPeriodos();
    }
    this.ver(c.id);
  }

  cerrar(): void {
    if (!this.detalle) return;
    this.confirmarCierre = false;
    this.accion(this.servicio.cerrar(this.detalle.id), () => this.cargarPeriodos());
  }

  aprobar(): void {
    if (!this.detalle) return;
    this.confirmarAprobacion = false;
    this.accion(this.servicio.aprobar(this.detalle.id), () => { this.cargarPeriodos(); this.cargarPorRevisar(); });
  }

  devolver(): void {
    const texto = this.observaciones.trim();
    if (!this.detalle || texto.length < 5) return;
    this.accion(this.servicio.observar(this.detalle.id, texto), () => {
      this.observando = false;
      this.observaciones = '';
      this.cargarPeriodos();
      this.cargarPorRevisar();
    });
  }

  descargar(tipo: ArchivoCuadre): void {
    if (!this.detalle || this.descargando) return;
    this.descargando = tipo;
    const r = this.detalle.resultado;
    const base = `${tipo === 'mural' ? 'mural' : 'cuadre'}-${r.escuela.codigoMineduc}-${r.periodo.inicio}`;
    this.servicio.archivo(this.detalle.id, tipo)
      .pipe(finalize(() => { this.descargando = null; this.cdr.markForCheck(); }))
      .subscribe({
        next: blob => this.guardar(blob, `${base}.${tipo === 'excel' ? 'xlsx' : 'pdf'}`),
        error: () => { this.error = 'No se pudo descargar el archivo. Intenta de nuevo.'; },
      });
  }

  private accion(peticion: Observable<ApiResponse<CuadreDetalle>>, despues: () => void): void {
    if (this.procesando) return;
    this.procesando = true;
    this.error = '';
    this.aviso = '';
    peticion.pipe(finalize(() => { this.procesando = false; this.cdr.markForCheck(); })).subscribe({
      next: r => {
        this.aviso = r.mensaje;
        if (r.data?.resultado) this.mostrar(r.data);
        despues();
      },
      error: e => this.fallo(e, 'No se pudo completar la acción'),
    });
  }

  private mostrar(d: CuadreDetalle): void {
    this.detalle = d;
    this.pestana = 'facturas';
    setTimeout(() => document.getElementById('cuadre-detalle')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  private guardar(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private fallo(e: any, porDefecto: string): void {
    this.error = e?.error?.mensaje ?? porDefecto;
    this.cargando = false;
    this.cdr.markForCheck();
  }
}
