import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { EscuelasService } from '../../../../core/services/escuelas';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';
import { AuthService } from '../../../../core/services/auth';
import { UsersService } from '../../../../core/services/users';
import { finalize } from 'rxjs';
import { LlenarIa } from '../../../../shared/components/ui/llenar-ia/llenar-ia';
import { LlenadoIa, aplicarCampos } from '../../../../core/services/ia';
import { NIVELES, NIVEL_LABELS, Nivel, limpiarMatricula, sumaMatricula } from '../../../../core/models/niveles';

@Component({
  selector: 'app-escuela-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal, LlenarIa],
  templateUrl: './escuela-list.html',
  styleUrls: ['./escuela-list.scss'],
})
export class EscuelaList implements OnInit {
  escuelas: any[] = [];
  loading = true;
  error = '';
  esTecnico = false;
  showModal = false;
  guardando = false;
  editando: any = null;
  formulario = this.formularioVacio();
  showUsuariosModal = false;
  escuelaUsuarios: any[] = [];
  usuariosDisponibles: any[] = [];
  usuarioId = '';
  escuelaSeleccionada: any = null;
  escuelaPendiente: any = null;
  desactivando = false;
  escuelaDetalle: any = null;
  readonly niveles = NIVELES;
  readonly nivelLabels = NIVEL_LABELS;

  constructor(
    private svc: EscuelasService,
    private auth: AuthService,
    private usersService: UsersService,
    private cdr: ChangeDetectorRef,
  ) {
    this.esTecnico = this.auth.rol() === 'tecnico_mineduc';
  }

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.error = '';
    this.loading = true;
    this.svc.getAll().pipe(
      finalize(() => {
        this.loading = false;
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: r => { this.escuelas = r.data ?? []; },
      error: () => { this.error = 'No se pudieron cargar las escuelas'; },
    });
  }

  desactivar(id: string): void {
    this.escuelaPendiente = this.escuelas.find(escuela => escuela.id === id) ?? null;
  }

  confirmarDesactivar(): void {
    if (!this.escuelaPendiente || this.desactivando) return;
    this.desactivando = true;
    this.svc.desactivar(this.escuelaPendiente.id).pipe(finalize(() => {
      this.desactivando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.escuelaPendiente = null; this.cargar(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo desactivar la escuela'; },
    });
  }

  abrirCrear(): void {
    this.editando = null;
    this.formulario = this.formularioVacio();
    this.showModal = true;
  }

  abrirEditar(escuela: any): void {
    this.editando = escuela;
    this.formulario = {
      codigoMineduc: escuela.codigoMineduc,
      nombre: escuela.nombre,
      municipio: escuela.municipio,
      departamento: escuela.departamento,
      direccion: escuela.direccion ?? '',
      matriculaActual: escuela.matriculaActual,
      renglon: escuela.renglon ?? '',
      matriculaNiveles: { ...(escuela.matriculaNiveles ?? {}) } as Partial<Record<Nivel, number | null>>,
    };
    this.showModal = true;
  }

  /** Valores que la IA leyó del documento; la matrícula viene por nivel. */
  aplicarIa(campos: LlenadoIa['campos']): void {
    const { matriculaNiveles, ...resto } = this.formulario;
    aplicarCampos(resto, campos);
    for (const nivel of NIVELES) {
      const valor = campos[`matricula_${nivel}`];
      if (typeof valor === 'number') matriculaNiveles[nivel] = valor;
    }
    this.formulario = { ...resto, matriculaNiveles };
  }

  verDetalle(escuela: any): void {
    this.escuelaDetalle = escuela;
  }

  /** Total que la API va a guardar si se llenó la matrícula por nivel. */
  get totalPorNivel(): number | null {
    return sumaMatricula(this.formulario.matriculaNiveles);
  }

  get renglonValido(): boolean {
    return !this.formulario.renglon || /^\d{3}$/.test(this.formulario.renglon);
  }

  guardar(): void {
    this.guardando = true;
    const datos = {
      nombre: this.formulario.nombre,
      municipio: this.formulario.municipio,
      departamento: this.formulario.departamento,
      direccion: this.formulario.direccion || undefined,
      matriculaActual: this.totalPorNivel ?? Number(this.formulario.matriculaActual),
      renglon: this.formulario.renglon || undefined,
      matriculaNiveles: limpiarMatricula(this.formulario.matriculaNiveles),
    };
    const request = this.editando
      ? this.svc.actualizar(this.editando.id, datos)
      : this.svc.crear({ ...datos, codigoMineduc: this.formulario.codigoMineduc });
    request.pipe(finalize(() => {
      this.guardando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.showModal = false; this.cargar(); },
      error: (error) => {
        this.error = error?.error?.mensaje ?? 'No se pudo guardar la escuela';
        this.cdr.markForCheck();
      },
    });
  }

  abrirUsuarios(escuela: any): void {
    this.escuelaSeleccionada = escuela;
    this.usuarioId = '';
    this.showUsuariosModal = true;
    this.cargarUsuariosEscuela();
  }

  cargarUsuariosEscuela(): void {
    if (!this.escuelaSeleccionada) return;
    this.svc.getUsuarios(this.escuelaSeleccionada.id).subscribe({
      next: response => {
        this.escuelaUsuarios = response.data ?? [];
        this.usersService.getAll().subscribe({
          next: users => {
            const asignados = new Set(this.escuelaUsuarios.map(link => link.usuario?.id));
            this.usuariosDisponibles = (users.data ?? []).filter(user => !asignados.has(user.id));
            this.cdr.markForCheck();
          },
        });
      },
      error: () => { this.error = 'No se pudieron cargar los usuarios de la escuela'; this.cdr.markForCheck(); },
    });
  }

  asignarUsuario(): void {
    if (!this.escuelaSeleccionada || !this.usuarioId) return;
    this.svc.asignarUsuario(this.escuelaSeleccionada.id, this.usuarioId).subscribe({
      next: () => { this.usuarioId = ''; this.cargarUsuariosEscuela(); },
      error: error => { this.error = error?.error?.mensaje ?? 'No se pudo asignar el usuario'; this.cdr.markForCheck(); },
    });
  }

  private formularioVacio() {
    return {
      codigoMineduc: '', nombre: '', municipio: '', departamento: '', direccion: '', matriculaActual: 0,
      renglon: '', matriculaNiveles: {} as Partial<Record<Nivel, number | null>>,
    };
  }
}