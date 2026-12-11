import { Component, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../../core/services/auth';
import { LayoutService } from '../../../../core/services/layout';
import { ROL_LABELS } from '../../../../core/models/user.model';
import { TemaService } from '../../../../core/services/tema';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  templateUrl: './topbar.html',
  styleUrls: ['./topbar.scss'],
})
export class Topbar {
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

  logout(): void { this.auth.logout(); }
}