import { Component, DestroyRef, OnInit, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, interval } from 'rxjs';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../../core/services/auth';
import { LayoutService } from '../../../../core/services/layout';
import { ROL_LABELS } from '../../../../core/models/user.model';
import { TemaService } from '../../../../core/services/tema';
import { NotificacionesService } from '../../../../core/services/notificaciones';

/** Cada cuánto se revisan avisos nuevos con la página abierta. */
const REVISAR_CADA_MS = 5 * 60_000;
/** Al cambiar de pantalla se revisa sólo si pasó al menos este tiempo. */
const MINIMO_ENTRE_REVISIONES_MS = 60_000;

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './topbar.html',
  styleUrls: ['./topbar.scss'],
})
export class Topbar implements OnInit {
  readonly avisos = inject(NotificacionesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private ultimaRevision = 0;

  get usuario() {
    return this.auth.usuario;
  }

  rolLabel = computed(() => {
    const rol = this.auth.rol();
    return rol ? ROL_LABELS[rol] : '';
  });

  readonly temas = {
    sistema: { icono: 'brightness_auto', texto: 'Modo: igual que el sistema' },
    claro: { icono: 'light_mode', texto: 'Modo claro' },
    oscuro: { icono: 'dark_mode', texto: 'Modo oscuro' },
  } as const;

  constructor(private auth: AuthService, public layout: LayoutService, public tema: TemaService) { }

  ngOnInit(): void {
    this.revisarAvisos(true);
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.revisarAvisos());
    interval(REVISAR_CADA_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.revisarAvisos(true));
  }

  /** Actualiza el número de la campana. Un error aquí no debe molestar a nadie. */
  revisarAvisos(forzar = false): void {
    const ahora = Date.now();
    if (!forzar && ahora - this.ultimaRevision < MINIMO_ENTRE_REVISIONES_MS) return;
    if (!this.auth.token()) return;
    this.ultimaRevision = ahora;
    this.avisos.listar().subscribe({ error: () => undefined });
  }

  logout(): void { this.auth.logout(); }
}