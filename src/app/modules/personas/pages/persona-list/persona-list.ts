import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { PersonasService } from '../../../../core/services/personas';
import { Persona, nombrePersona } from '../../../../core/models/persona.model';
import { ROL_LABELS } from '../../../../core/models/user.model';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';

@Component({
  selector: 'app-persona-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, MatIconModule, PageHeader, Loading, EmptyState],
  templateUrl: './persona-list.html',
  styleUrl: './persona-list.scss',
})
export class PersonaList implements OnInit {
  personas: Persona[] = [];
  busqueda = '';
  loading = true;
  error = '';
  readonly nombre = nombrePersona;
  readonly rolLabels: Record<string, string> = ROL_LABELS;

  showModal = false;
  editando: Persona | null = null;
  guardando = false;
  errorModal = '';
  formulario = this.formularioVacio();

  detalle: Persona | null = null;
  cargandoDetalle = false;

  constructor(
    private readonly personasService: PersonasService,
    private readonly cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.loading = true;
    this.error = '';
    this.personasService.getAll(this.busqueda).pipe(finalize(() => {
      this.loading = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => { this.personas = r.data ?? []; },
      error: () => { this.error = 'No se pudieron cargar las personas'; },
    });
  }

  abrirCrear(): void {
    this.editando = null;
    this.errorModal = '';
    this.formulario = this.formularioVacio();
    this.showModal = true;
  }

  abrirEditar(p: Persona): void {
    this.editando = p;
    this.errorModal = '';
    this.formulario = {
      nombres: p.nombres,
      apellidos: p.apellidos ?? '',
      telefono: p.telefono ?? '',
      correo: p.correo ?? '',
      activo: p.activo,
    };
    this.showModal = true;
  }

  guardar(): void {
    const f = this.formulario;
    const datos = {
      nombres: f.nombres.trim(),
      apellidos: f.apellidos.trim(),
      telefono: f.telefono.trim() || undefined,
      correo: f.correo.trim() || undefined,
    };
    this.guardando = true;
    this.errorModal = '';
    const peticion = this.editando
      ? this.personasService.actualizar(this.editando.id, { ...datos, activo: f.activo })
      : this.personasService.crear(datos);
    peticion.pipe(finalize(() => {
      this.guardando = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: () => { this.showModal = false; this.cargar(); },
      error: e => { this.errorModal = mensajeDe(e, 'No se pudo guardar la persona'); },
    });
  }

  verUsuarios(p: Persona): void {
    this.detalle = p;
    this.cargandoDetalle = true;
    this.personasService.getById(p.id).pipe(finalize(() => {
      this.cargandoDetalle = false;
      this.cdr.markForCheck();
    })).subscribe({
      next: r => { this.detalle = r.data; },
      error: () => { this.detalle = { ...p, usuarios: [] }; },
    });
  }

  private formularioVacio() {
    return { nombres: '', apellidos: '', telefono: '', correo: '', activo: true };
  }
}

function mensajeDe(e: any, porDefecto: string): string {
  const m = e?.error?.mensaje ?? e?.error?.message;
  return Array.isArray(m) ? m.join('. ') : (m || porDefecto);
}
