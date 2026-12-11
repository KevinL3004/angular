import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { ComprasService } from '../../../../core/services/compras';
import { PlanesService } from '../../../../core/services/planes';
import { MenusService } from '../../../../core/services/menus';
import { AuthService } from '../../../../core/services/auth';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';

@Component({
  selector: 'app-compra-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal],
  templateUrl: './compra-list.html',
  styleUrl: './compra-list.scss',
})
export class CompraList implements OnInit {
  escuelas: any[] = [];
  compras: any[] = [];
  planes: any[] = [];
  proveedores: any[] = [];
  alimentos: any[] = [];
  escuelaId = '';
  loading = true;
  showModal = false;
  compraDetalle: any = null;
  compraConciliacion: any = null;
  conciliacion: any = null;
  cargandoConciliacion = false;
  facturaSubiendoId: string | null = null;
  compraPendiente: any = null;
  accionPendiente: 'verificar' | 'rechazar' | null = null;
  actualizandoEstado = false;
  motivoRechazo = '';
  // Recepción del producto por la OPF.
  compraRecepcion: any = null;
  recepcion = { conforme: true, observaciones: '' };
  guardandoRecepcion = false;
  resumen: any = null;
  aviso = '';
  private readonly miId: string | null;
  guardando = false;
  puedeRegistrar = false;
  puedeRevisar = false;
  error = '';
  nueva = this.formularioVacio();
  // Lectura del XML de la factura electrónica (FEL) de la SAT, sin IA.
  leyendoFel = false;
  fel: { faltan: string[]; vendedor: { nombre: string; nit: string | null } | null; sinAlimento: string[] } | null = null;

  constructor(
    private readonly comprasService: ComprasService,
    private readonly planesService: PlanesService,
    private readonly menusService: MenusService,
    private readonly auth: AuthService,
    private readonly cdr: ChangeDetectorRef,
  ) {
    const rol = this.auth.rol();
    // La OPF registra y recibe; la técnico y el director revisan. Nadie revisa su propia compra.
    this.puedeRegistrar = ['director', 'docente_encargado', 'secretaria_opf'].includes(rol ?? '');
    this.puedeRevisar = ['tecnico_mineduc', 'director'].includes(rol ?? '');
    this.miId = this.auth.usuario()?.id ?? null;
  }

  ngOnInit(): void {
    // Solo las escuelas de la persona (la técnico ve las suyas).
    this.planesService.escuelas().subscribe({
      next: response => {
        this.escuelas = response.data ?? [];
        if (this.escuelas.length) {
          this.escuelaId = this.escuelas[0].id;
          this.cargar();
        } else {
          this.loading = false;
          this.cdr.markForCheck();
        }
      },
      error: () => { this.loading = false; this.error = 'No se pudieron cargar las escuelas'; this.cdr.markForCheck(); },
    });
    this.menusService.getAlimentos().subscribe({ next: response => { this.alimentos = response.data ?? []; this.cdr.markForCheck(); } });
  }

  cargar(): void {
    if (!this.escuelaId) return;
    this.loading = true;
    this.error = '';
    this.comprasService.getResumen(this.escuelaId).subscribe({ next: response => { this.resumen = response.data ?? null; this.cdr.markForCheck(); } });
    this.comprasService.getPlanes(this.escuelaId).subscribe({ next: response => { this.planes = response.data ?? []; this.cdr.markForCheck(); } });
    this.comprasService.getProveedores(this.escuelaId).subscribe({ next: response => { this.proveedores = response.data ?? []; this.cdr.markForCheck(); } });
    this.comprasService.getCompras(this.escuelaId).pipe(finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: response => { this.compras = response.data ?? []; },
      error: () => { this.error = 'No se pudieron cargar las compras'; },
    });
  }

  abrirRegistro(): void {
    this.nueva = this.formularioVacio();
    this.nueva.fechaCompra = new Date().toISOString().slice(0, 10);
    this.fel = null;
    this.showModal = true;
  }

  seleccionarPlan(): void {
    // Si los artículos vienen de la factura, el plan no los reemplaza.
    if (this.fel) return;
    const plan = this.planes.find(item => item.id === this.nueva.planId);
    this.nueva.items = (plan?.items ?? []).map((item: any) => ({
      alimentoId: item.alimento?.id ?? item.alimentoId ?? '',
      cantidadComprada: Number(item.cantidadAComprar) || 0,
      unidad: item.unidad ?? '',
      precioUnitarioQ: Number(item.precioUnitarioQ) || 0,
    }));
  }

  leerFel(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo || !this.escuelaId) return;
    if (!archivo.name.toLowerCase().endsWith('.xml')) {
      this.error = 'Elige el archivo XML de la factura electrónica';
      this.cdr.markForCheck();
      return;
    }
    this.leyendoFel = true;
    this.error = '';
    this.comprasService.leerFacturaFel(this.escuelaId, archivo).pipe(finalize(() => {
      this.leyendoFel = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: response => this.aplicarFel(response.data),
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo leer la factura'; },
    });
  }

  aplicarFel(datos: any): void {
    if (!datos) return;
    if (datos.numeroFactura) this.nueva.numeroFactura = datos.numeroFactura;
    if (datos.fechaCompra) this.nueva.fechaCompra = datos.fechaCompra;
    if (datos.proveedorId) this.nueva.proveedorId = datos.proveedorId;
    if (datos.autorizacion) this.nueva.autorizacionFel = datos.autorizacion;
    const items = datos.items ?? [];
    this.nueva.items = items.map((item: any) => ({
      alimentoId: item.alimentoId ?? '',
      cantidadComprada: Number(item.cantidad) || 0,
      unidad: item.unidad ?? '',
      precioUnitarioQ: Number(item.precioUnitarioQ) || 0,
    }));
    this.fel = {
      faltan: datos.faltan ?? [],
      vendedor: datos.proveedorId ? null : (datos.vendedor ?? null),
      sinAlimento: items.filter((item: any) => !item.alimentoId).map((item: any) => item.descripcion),
    };
  }

  quitarFel(): void {
    this.nueva = this.formularioVacio();
    this.nueva.fechaCompra = new Date().toISOString().slice(0, 10);
    this.fel = null;
  }

  agregarItem(): void {
    this.nueva.items.push({ alimentoId: '', cantidadComprada: 0, unidad: '', precioUnitarioQ: 0 });
  }

  quitarItem(index: number): void {
    this.nueva.items.splice(index, 1);
  }

  total(): number {
    return this.nueva.items.reduce((sum, item) => sum + Number(item.cantidadComprada) * Number(item.precioUnitarioQ), 0);
  }

  formularioValido(): boolean {
    return Boolean(this.nueva.planId && this.nueva.fechaCompra && this.nueva.items.length)
      && this.total() > 0
      && this.nueva.items.every(item => item.alimentoId && item.cantidadComprada > 0 && item.precioUnitarioQ > 0 && item.unidad.trim());
  }

  guardar(): void {
    this.guardando = true;
    const payload = {
      ...this.nueva,
      proveedorId: this.nueva.proveedorId || undefined,
      autorizacionFel: this.nueva.autorizacionFel || undefined,
      items: this.nueva.items.map(item => ({
        ...item,
        cantidadComprada: Number(item.cantidadComprada),
        precioUnitarioQ: Number(item.precioUnitarioQ),
      })),
    };
    this.comprasService.registrarCompra(payload).pipe(finalize(() => {
      this.guardando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.showModal = false; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo registrar la compra'; this.cdr.markForCheck(); },
    });
  }

  cambiarEstado(compra: any, accion: 'verificar' | 'rechazar'): void {
    this.compraPendiente = compra;
    this.accionPendiente = accion;
    this.motivoRechazo = '';
  }

  esMia(compra: any): boolean {
    return !!this.miId && compra?.registradoPorId === this.miId;
  }

  // Lo que falta para verificar; vacío si ya se puede.
  faltaParaVerificar(compra: any): string {
    if (this.esMia(compra)) return 'Otra persona debe revisar esta compra';
    const faltan: string[] = [];
    if (!compra.facturaAdjunta) faltan.push('la factura');
    if (!compra.numeroFactura) faltan.push('el número de factura');
    if (!compra.proveedor) faltan.push('el proveedor');
    else if (!compra.proveedor.nit) faltan.push('el NIT del proveedor');
    if (!compra.recibidoEn) faltan.push('la recepción');
    else if (!compra.recepcionConforme) faltan.push('una recepción conforme');
    return faltan.length ? `Falta ${faltan.join(', ')}` : '';
  }

  abrirRecepcion(compra: any): void {
    this.compraRecepcion = compra;
    this.recepcion = {
      conforme: compra.recepcionConforme ?? true,
      observaciones: compra.recepcionObservaciones ?? '',
    };
  }

  recepcionValida(): boolean {
    return this.recepcion.conforme || !!this.recepcion.observaciones.trim();
  }

  guardarRecepcion(): void {
    if (!this.compraRecepcion || !this.recepcionValida() || this.guardandoRecepcion) return;
    this.guardandoRecepcion = true;
    this.comprasService.registrarRecepcion(this.compraRecepcion.id, {
      conforme: this.recepcion.conforme,
      observaciones: this.recepcion.observaciones.trim() || undefined,
    }).pipe(finalize(() => {
      this.guardandoRecepcion = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.compraRecepcion = null; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo guardar la recepción'; this.cdr.markForCheck(); },
    });
  }

  estadoTexto(estado: string): string {
    return ({ registrada: 'Por revisar', verificada: 'Verificada', rechazada: 'Rechazada' } as Record<string, string>)[estado] ?? estado;
  }

  verDetalle(compra: any): void {
    this.compraDetalle = compra;
  }

  seleccionarFactura(compra: any, event: Event): void {
    const input = event.target as HTMLInputElement;
    const factura = input.files?.[0];
    input.value = '';
    if (!factura) return;
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(factura.type)) {
      this.error = 'La factura debe ser PDF, JPEG, PNG o WebP';
      this.cdr.markForCheck();
      return;
    }
    this.facturaSubiendoId = compra.id;
    this.comprasService.subirFactura(compra.id, factura).pipe(finalize(() => {
      this.facturaSubiendoId = null;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => this.cargar(),
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo adjuntar la factura'; this.cdr.markForCheck(); },
    });
  }

  descargarFactura(compra: any): void {
    this.comprasService.descargarFactura(compra.id).subscribe({
      next: blob => this.descargarBlob(blob, compra.facturaNombreOriginal || `factura-${compra.id}`),
      error: () => { this.error = 'No se pudo descargar la factura'; this.cdr.markForCheck(); },
    });
  }

  abrirConciliacion(compra: any): void {
    this.compraConciliacion = compra;
    this.conciliacion = null;
    this.cargandoConciliacion = true;
    this.comprasService.getConciliacion(compra.id).pipe(finalize(() => {
      this.cargandoConciliacion = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: response => { this.conciliacion = response.data; },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo calcular la conciliación'; this.cdr.markForCheck(); },
    });
  }

  private descargarBlob(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = nombre;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  confirmarCambioEstado(): void {
    if (!this.compraPendiente || !this.accionPendiente || this.actualizandoEstado) return;
    const compra = this.compraPendiente;
    const accion = this.accionPendiente;
    if (accion === 'rechazar' && !this.motivoRechazo.trim()) return;
    const request = accion === 'verificar'
      ? this.comprasService.verificarCompra(compra.id)
      : this.comprasService.rechazarCompra(compra.id, this.motivoRechazo.trim());
    this.actualizandoEstado = true;
    this.aviso = '';
    request.pipe(finalize(() => {
      this.actualizandoEstado = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: response => {
        // Al verificar, el mensaje dice si algo quedó para sumar a mano al inventario.
        if (accion === 'verificar') this.aviso = response?.mensaje ?? '';
        this.compraPendiente = null;
        this.accionPendiente = null;
        this.cargar();
      },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo actualizar la compra'; this.cdr.markForCheck(); },
    });
  }

  private formularioVacio() {
    return {
      planId: '', proveedorId: '', fechaCompra: '',
      numeroFactura: '', autorizacionFel: '', observaciones: '',
      items: [] as { alimentoId: string; cantidadComprada: number; unidad: string; precioUnitarioQ: number }[],
    };
  }
}