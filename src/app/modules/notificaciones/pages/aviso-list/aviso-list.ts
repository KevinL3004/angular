import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { finalize } from 'rxjs';
import { Aviso, ICONO_AVISO, NotificacionesService, enlaceInterno } from '../../../../core/services/notificaciones';
import { PageHeader } from '../../../../shared/components/ui/page-header/page-header';
import { Loading } from '../../../../shared/components/ui/loading/loading';
import { EmptyState } from '../../../../shared/components/ui/empty-state/empty-state';

@Component({
  selector: 'app-aviso-list',
  standalone: true,
  imports: [CommonModule, MatIconModule, PageHeader, Loading, EmptyState],
  templateUrl: './aviso-list.html',
  styleUrl: './aviso-list.scss',
})
export class AvisoList implements OnInit {
  avisos: Aviso[] = [];
  loading = true;
  error = '';
  marcandoTodas = false;
  // Correo diario con el resumen.
  avisosCorreo = true;
  tieneCorreo = true;
  preferenciasCargadas = false;
  guardandoPreferencia = false;
  mensajePreferencia = '';

  constructor(
    readonly servicio: NotificacionesService,
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
  ) { }

  ngOnInit(): void {
    this.cargar();
    this.servicio.preferencias().subscribe({
      next: r => {
        this.avisosCorreo = r.data?.avisosCorreo ?? true;
        this.tieneCorreo = r.data?.tieneCorreo ?? true;
        this.preferenciasCargadas = true;
        this.cdr.markForCheck();
      },
      error: () => undefined,
    });
  }

  get hayNoLeidos(): boolean {
    return this.avisos.some(a => !a.leida);
  }

  icono(tipo: string): string {
    return ICONO_AVISO[tipo] ?? 'notifications';
  }

  cargar(): void {
    this.loading = true;
    this.error = '';
    this.servicio.listar()
      .pipe(finalize(() => { this.loading = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: r => { this.avisos = r.data?.avisos ?? []; },
        error: () => { this.error = 'No se pudieron cargar los avisos. Intenta de nuevo.'; },
      });
  }

  abrir(aviso: Aviso): void {
    const destino = enlaceInterno(aviso.enlace);
    if (!aviso.leida) this.marcar(aviso);
    if (destino) this.router.navigateByUrl(destino);
  }

  marcar(aviso: Aviso): void {
    if (aviso.leida) return;
    aviso.leida = true;
    this.servicio.marcarLeida(aviso.id).subscribe({
      error: () => { aviso.leida = false; this.cdr.markForCheck(); },
    });
  }

  marcarTodas(): void {
    this.marcandoTodas = true;
    this.servicio.marcarTodas()
      .pipe(finalize(() => { this.marcandoTodas = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: () => { this.avisos.forEach(a => (a.leida = true)); },
        error: () => { this.error = 'No se pudieron marcar los avisos. Intenta de nuevo.'; },
      });
  }

  cambiarCorreo(valor: boolean): void {
    const anterior = this.avisosCorreo;
    this.avisosCorreo = valor;
    this.guardandoPreferencia = true;
    this.mensajePreferencia = '';
    this.servicio.cambiarPreferencias(valor)
      .pipe(finalize(() => { this.guardandoPreferencia = false; this.cdr.markForCheck(); }))
      .subscribe({
        next: () => {
          this.mensajePreferencia = valor ? 'Recibirás un resumen diario por correo.' : 'Ya no recibirás avisos por correo.';
        },
        error: () => {
          this.avisosCorreo = anterior;
          this.mensajePreferencia = 'No se pudo guardar. Intenta de nuevo.';
        },
      });
  }
}
