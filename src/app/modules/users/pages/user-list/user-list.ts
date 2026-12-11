import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';
import { UsersService } from '../../../../core/services/users';
import { PersonasService } from '../../../../core/services/personas';
import { AuthService } from '../../../../core/services/auth';
import { Persona, nombrePersona } from '../../../../core/models/persona.model';
import { Usuario, ROL_LABELS } from '../../../../core/models/user.model';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';
import { ConfirmModal } from '../../../../shared/components/ui/confirm-modal/confirm-modal';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-user-list',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, PageHeader, Loading, EmptyState, ConfirmModal],
  templateUrl: './user-list.html',
  styleUrl: './user-list.scss',
})
export class UserList implements OnInit {
  usuarios: Usuario[] = [];
  loading = true;
  error = '';
  readonly rolLabels = ROL_LABELS;
  get roles(): (keyof typeof ROL_LABELS)[] {
    const todos = Object.keys(ROL_LABELS) as (keyof typeof ROL_LABELS)[];
    return this.auth.rol() === 'tecnico_mineduc' ? todos : todos.filter(r => r !== 'tecnico_mineduc');
  }
  readonly nombrePersona = nombrePersona;
  personas: Persona[] = [];
  modoPersona: 'existente' | 'nueva' = 'existente';
  persona = this.personaVacia();
  errorModal = '';
  showModal = false;
  editando: Usuario | null = null;
  guardando = false;
  usuarioPendiente: Usuario | null = null;
  confirmandoEstado = false;
  formulario = this.formularioVacio();

  constructor(
    private readonly usersService: UsersService,
    private readonly personasService: PersonasService,
    private readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargar();
    const personaId = this.route.snapshot.queryParamMap.get('persona');
    if (personaId) this.abrirCrear(personaId);
  }

  cargar(): void {
    this.loading = true;
    this.error = '';
    this.usersService.getAll().pipe(
      finalize(() => {
        this.loading = false;
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: response => {
        this.usuarios = response.data ?? [];
      },
      error: () => {
        this.error = 'No se pudieron cargar los usuarios';
      },
    });
  }

  abrirCrear(personaId = ''): void {
    this.editando = null;
    this.errorModal = '';
    this.formulario = { ...this.formularioVacio(), personaId };
    this.persona = this.personaVacia();
    this.showModal = true;
    this.personasService.getAll().subscribe({
      next: r => {
        this.personas = (r.data ?? []).filter(p => p.activo);
        this.modoPersona = personaId || this.personas.length ? 'existente' : 'nueva';
        this.cdr.markForCheck();
      },
      error: () => { this.modoPersona = 'nueva'; this.cdr.markForCheck(); },
    });
  }

  abrirEditar(usuario: Usuario): void {
    this.editando = usuario;
    this.formulario = {
      username: usuario.username,
      personaId: usuario.personaId ?? '',
      correo: usuario.correo ?? '',
      rol: usuario.rol,
      password: '',
    };
    this.errorModal = '';
    this.showModal = true;
  }

  get puedeGuardar(): boolean {
    const f = this.formulario;
    if (this.guardando) return false;
    if (this.editando) return !f.password || f.password.length >= 8;
    const personaOk = this.modoPersona === 'existente' ? !!f.personaId : this.persona.nombres.trim().length >= 2;
    return personaOk && f.username.trim().length >= 4 && f.password.length >= 8;
  }

  guardar(): void {
    const f = this.formulario;
    this.guardando = true;
    this.errorModal = '';
    const request = this.editando
      ? this.usersService.actualizar(this.editando.id, {
          correo: f.correo.trim() || undefined,
          rol: f.rol,
          ...(f.password ? { password: f.password } : {}),
        })
      : this.usersService.crear({
          username: f.username.trim(),
          password: f.password,
          rol: f.rol,
          correo: f.correo.trim() || undefined,
          ...(this.modoPersona === 'existente'
            ? { personaId: f.personaId }
            : { persona: {
                nombres: this.persona.nombres.trim(),
                apellidos: this.persona.apellidos.trim(),
                telefono: this.persona.telefono.trim() || undefined,
              } }),
        });

    request.pipe(finalize(() => {
      this.guardando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => {
        this.showModal = false;
        this.cargar();
      },
      error: (error) => {
        const m = error?.error?.mensaje ?? error?.error?.message;
        this.errorModal = (Array.isArray(m) ? m.join('. ') : m) || 'No se pudo guardar el usuario';
        this.cdr.markForCheck();
      },
    });
  }

  cambiarEstado(usuario: Usuario): void {
    this.usuarioPendiente = usuario;
  }

  confirmarCambioEstado(): void {
    if (!this.usuarioPendiente || this.confirmandoEstado) return;
    const usuario = this.usuarioPendiente;
    const accion = usuario.activo ? 'desactivar' : 'activar';
    this.confirmandoEstado = true;
    this.usersService.actualizar(usuario.id, { activo: !usuario.activo }).pipe(finalize(() => {
      this.confirmandoEstado = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.usuarioPendiente = null; this.cargar(); },
      error: () => {
        this.error = `No se pudo ${accion} el usuario`;
        this.cdr.markForCheck();
      },
    });
  }

  private formularioVacio() {
    return { username: '', personaId: '', correo: '', rol: 'director' as keyof typeof ROL_LABELS, password: '' };
  }

  private personaVacia() {
    return { nombres: '', apellidos: '', telefono: '' };
  }
}
