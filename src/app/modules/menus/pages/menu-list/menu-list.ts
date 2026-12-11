import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { MenusService } from '../../../../core/services/menus';
import { AuthService } from '../../../../core/services/auth';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';
import { NIVELES, NIVEL_LABELS } from '../../../../core/models/niveles';

@Component({
  selector: 'app-menu-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal],
  templateUrl: './menu-list.html',
  styleUrls: ['./menu-list.scss'],
})
export class MenuList implements OnInit {
  menus: any[] = [];
  loading = true;
  error = '';
  esTecnico = false;
  showModal = false;
  guardando = false;
  menuDetalle: any = null;
  menuPendiente: any = null;
  accionPendiente: 'publicar' | 'vigente' | null = null;
  actualizandoEstado = false;
  alimentos: any[] = [];
  showDocumentoModal = false;
  subiendoDocumento = false;
  archivoDocumento: File | null = null;
  menuRaciones: any = null;
  guardandoRaciones = false;
  raciones: any[] = [];
  opcionCodigo = '';
  grupoBeneficiarioSugerencia = '';
  estudiantesSugerencia = 1;
  sugerencia: any = null;
  cargandoSugerencia = false;
  documento = { nombre: '', descripcion: '', fechaInicio: '', fechaFin: '', nivelEducativo: '', departamento: '', grupoBeneficiario: '', numeroEntrega: '', diasCobertura: null as number | null, montoDiarioAlumnoQ: null as number | null };
  nuevo = this.menuVacio();
  readonly diasSemana = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];
  readonly niveles = NIVELES;
  readonly nivelLabels = NIVEL_LABELS as Record<string, string>;
  // Lectura con IA del PDF (se guarda solo cuando la técnico confirma)
  leyendo = false;
  lectura: { iaRegistroId: string; nota: string; original: string; extraccion: any } | null = null;
  datosMenu = { departamento: '', niveles: [] as string[] };
  guardandoDatos = false;
  avisoDatos = '';

  constructor(
    private svc: MenusService,
    private auth: AuthService,
    private cdr: ChangeDetectorRef,
  ) {
    this.esTecnico = this.auth.rol() === 'tecnico_mineduc';
  }

  ngOnInit(): void {
    this.cargar();
    this.svc.getAlimentos().subscribe({ next: r => { this.alimentos = r.data ?? []; this.cdr.markForCheck(); } });
  }

  cargar(): void {
    this.loading = true;
    this.svc.getAll().pipe(
      finalize(() => { this.loading = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: r => { this.menus = r.data ?? []; },
      error: () => { this.error = 'No se pudieron cargar los menús'; },
    });
  }

  pedirPublicar(menu: any): void {
    this.menuPendiente = menu;
    this.accionPendiente = 'publicar';
  }

  pedirMarcarVigente(menu: any): void {
    this.menuPendiente = menu;
    this.accionPendiente = 'vigente';
  }

  confirmarEstado(): void {
    if (!this.menuPendiente || !this.accionPendiente || this.actualizandoEstado) return;
    const request = this.accionPendiente === 'publicar'
      ? this.svc.publicar(this.menuPendiente.id)
      : this.svc.marcarVigente(this.menuPendiente.id);
    this.actualizandoEstado = true;
    request.pipe(finalize(() => {
      this.actualizandoEstado = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.menuPendiente = null; this.accionPendiente = null; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo actualizar el menú'; },
    });
  }

  verDetalle(menu: any): void {
    this.menuDetalle = menu;
  }

  abrirCrear(): void {
    this.nuevo = this.menuVacio();
    this.showModal = true;
  }

  abrirCargaDocumento(): void {
    this.documento = { nombre: '', descripcion: '', fechaInicio: '', fechaFin: '', nivelEducativo: '', departamento: '', grupoBeneficiario: '', numeroEntrega: '', diasCobertura: null, montoDiarioAlumnoQ: null };
    this.archivoDocumento = null;
    this.showDocumentoModal = true;
  }

  seleccionarDocumento(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.archivoDocumento = input.files?.[0] ?? null;
    if (this.archivoDocumento && !this.documento.nombre) this.documento.nombre = this.archivoDocumento.name.replace(/\.pdf$/i, '');
  }

  subirDocumento(): void {
    if (!this.archivoDocumento) return;
    const form = new FormData();
    form.append('documento', this.archivoDocumento);
    Object.entries(this.documento).forEach(([key, value]) => {
      if (value !== null && value !== '') form.append(key, String(value));
    });
    this.subiendoDocumento = true;
    this.svc.subirDocumento(form).pipe(finalize(() => {
      this.subiendoDocumento = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.showDocumentoModal = false; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo cargar el PDF'; this.cdr.markForCheck(); },
    });
  }

  descargarDocumento(menu: any): void {
    this.svc.descargarDocumento(menu.id).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = menu.documentoNombre || `${menu.nombre}.pdf`;
        anchor.click();
        URL.revokeObjectURL(url);
      },
      error: () => { this.error = 'No se pudo descargar el documento'; this.cdr.markForCheck(); },
    });
  }

  abrirRaciones(menu: any): void {
    this.menuRaciones = menu;
    this.raciones = (menu.itemsRacion ?? []).map((item: any) => ({ ...item }));
    this.opcionCodigo = '';
    this.grupoBeneficiarioSugerencia = '';
    this.estudiantesSugerencia = 1;
    this.sugerencia = null;
    this.lectura = null;
    this.avisoDatos = '';
    this.datosMenu = { departamento: menu.departamento ?? '', niveles: [...(menu.niveles ?? [])] };
  }

  cerrarRaciones(): void {
    // Cerrar sin guardar descarta la lectura con IA, para que quede registrada como rechazada.
    if (this.lectura) this.descartarLectura();
    this.menuRaciones = null;
  }

  leerConIa(): void {
    if (!this.menuRaciones || this.leyendo) return;
    if (this.raciones.length && !confirm('La lectura reemplaza los renglones que tienes en pantalla (no se guarda hasta que confirmes). ¿Continuar?')) return;
    this.error = '';
    this.leyendo = true;
    this.svc.leerConIa(this.menuRaciones.id).pipe(finalize(() => {
      this.leyendo = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => {
        const renglones = (r.data.renglones ?? []).map((item: any) => ({ ...item, alimentoId: '', grupoNutriente: '' }));
        this.raciones = renglones;
        this.lectura = { iaRegistroId: r.data.iaRegistroId, nota: r.data.nota, original: JSON.stringify(renglones), extraccion: r.data.extraccion };
        const ex = r.data.extraccion ?? {};
        if (!this.datosMenu.departamento && ex.departamento) this.datosMenu.departamento = ex.departamento;
        if (!this.datosMenu.niveles.length && Array.isArray(ex.niveles)) this.datosMenu.niveles = ex.niveles.filter((n: string) => (NIVELES as readonly string[]).includes(n));
      },
      error: e => { this.error = e?.error?.mensaje ?? 'No se pudo leer el PDF'; },
    });
  }

  descartarLectura(): void {
    if (!this.menuRaciones || !this.lectura) return;
    const { iaRegistroId } = this.lectura;
    this.svc.rechazarLectura(this.menuRaciones.id, iaRegistroId).subscribe({ error: () => undefined });
    this.lectura = null;
    this.raciones = (this.menuRaciones.itemsRacion ?? []).map((item: any) => ({ ...item }));
  }

  alternarNivel(nivel: string, marcado: boolean): void {
    const actuales = this.datosMenu.niveles.filter(n => n !== nivel);
    this.datosMenu.niveles = marcado ? NIVELES.filter(n => n === nivel || actuales.includes(n)) : actuales;
  }

  guardarDatos(): void {
    if (!this.menuRaciones) return;
    this.guardandoDatos = true;
    this.avisoDatos = '';
    this.svc.actualizarDatos(this.menuRaciones.id, {
      departamento: this.datosMenu.departamento.trim() || undefined,
      niveles: this.datosMenu.niveles,
    }).pipe(finalize(() => {
      this.guardandoDatos = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => {
        this.menuRaciones.departamento = this.datosMenu.departamento.trim();
        this.menuRaciones.niveles = [...this.datosMenu.niveles];
        this.avisoDatos = 'Datos del menú guardados.';
      },
      error: e => { this.error = e?.error?.mensaje ?? 'No se pudieron guardar los datos del menú'; },
    });
  }

  agregarRacion(): void {
    this.raciones.push({
      opcionCodigo: 'A',
      grupoBeneficiario: this.menuRaciones?.grupoBeneficiario || '',
      preparacion: '',
      porcionesReceta: 40,
      alimentoNombre: '',
      presentacion: '',
      cantidad: 1,
      unidad: 'unidad',
      origenCompra: 'por_definir',
      grupoNutriente: '',
      alimentoId: '',
    });
  }

  quitarRacion(index: number): void {
    this.raciones.splice(index, 1);
  }

  guardarRaciones(): void {
    if (!this.menuRaciones) return;
    this.guardandoRaciones = true;
    const items = this.raciones.map(item => ({
      opcionCodigo: item.opcionCodigo,
      grupoBeneficiario: item.grupoBeneficiario,
      preparacion: item.preparacion || undefined,
      alimentoNombre: item.alimentoNombre,
      presentacion: item.presentacion ?? '',
      cantidad: Number(item.cantidad),
      unidad: item.unidad,
      porcionesReceta: item.porcionesReceta ? Number(item.porcionesReceta) : undefined,
      origenCompra: item.origenCompra || undefined,
      alimentoId: item.alimentoId || undefined,
      grupoNutriente: item.grupoNutriente || undefined,
    }));
    const ia = this.lectura
      ? { iaRegistroId: this.lectura.iaRegistroId, iaDecision: (JSON.stringify(this.raciones) === this.lectura.original ? 'aceptada' : 'editada') as 'aceptada' | 'editada' }
      : undefined;
    this.svc.guardarOpcionesRacion(this.menuRaciones.id, items, ia).pipe(finalize(() => {
      this.guardandoRaciones = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.lectura = null; this.menuRaciones = null; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudieron guardar los renglones oficiales'; this.cdr.markForCheck(); },
    });
  }

  solicitarSugerencia(): void {
    if (!this.menuRaciones || !this.opcionCodigo || !this.grupoBeneficiarioSugerencia || this.estudiantesSugerencia < 1) return;
    this.cargandoSugerencia = true;
    this.svc.sugerirCompra(this.menuRaciones.id, {
      opcionCodigo: this.opcionCodigo,
      grupoBeneficiario: this.grupoBeneficiarioSugerencia,
      estudiantes: Number(this.estudiantesSugerencia),
    }).pipe(finalize(() => {
      this.cargandoSugerencia = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: response => { this.sugerencia = response.data; },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo calcular la sugerencia'; this.cdr.markForCheck(); },
    });
  }

  get opcionesRacion(): { codigo: string; grupo: string }[] {
    const unique = new Map<string, { codigo: string; grupo: string }>();
    for (const item of this.menuRaciones?.itemsRacion ?? []) {
      const key = `${item.opcionCodigo}|${item.grupoBeneficiario}`;
      unique.set(key, { codigo: item.opcionCodigo, grupo: item.grupoBeneficiario });
    }
    return [...unique.values()];
  }

  nivelesTexto(niveles: string[] | null | undefined): string {
    return (niveles ?? []).map(n => this.nivelLabels[n] ?? n).join(', ');
  }

  get racionesValidas(): boolean {
    return this.raciones.length > 0 && this.raciones.every(item => item.opcionCodigo && item.grupoBeneficiario && item.alimentoNombre
      && item.unidad && item.cantidad !== null && item.cantidad !== '' && Number(item.cantidad) >= 0);
  }

  agregarDia(): void {
    this.nuevo.dias.push(this.diaVacio());
  }

  quitarDia(index: number): void {
    this.nuevo.dias.splice(index, 1);
  }

  agregarIngrediente(dia: any): void {
    dia.ingredientes.push({ alimentoId: '', cantidadPorEstudianteG: 0, unidad: 'g' });
  }

  guardar(): void {
    const dias = this.nuevo.dias.map((dia: any) => ({
      ...dia,
      kcalEstimadas: dia.kcalEstimadas ? Number(dia.kcalEstimadas) : undefined,
      ingredientes: dia.ingredientes.filter((item: any) => item.alimentoId && item.cantidadPorEstudianteG > 0)
        .map((item: any) => ({ ...item, cantidadPorEstudianteG: Number(item.cantidadPorEstudianteG) })),
    }));
    this.guardando = true;
    this.svc.crear({ ...this.nuevo, dias }).pipe(
      finalize(() => { this.guardando = false; this.cdr.markForCheck(); }),
    ).subscribe({
      next: () => { this.showModal = false; this.cargar(); },
      error: (error) => { this.error = error?.error?.mensaje ?? 'No se pudo crear el menú'; this.cdr.markForCheck(); },
    });
  }

  private menuVacio() {
    return { nombre: '', descripcion: '', fechaInicio: '', fechaFin: '', dias: [] as any[] };
  }

  private diaVacio() {
    return { semanaNumero: 1, dia: 'lunes', descripcionRefaccion: '', kcalEstimadas: null as number | null, ingredientes: [] as any[] };
  }

  estadoClass(estado: string): string {
    const map: Record<string, string> = {
      borrador: 'gray',
      publicado: 'blue',
      vigente: 'green',
      vencido: 'red',
    };
    return map[estado] ?? 'gray';
  }
}