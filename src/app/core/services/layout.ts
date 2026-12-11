import { Injectable, signal } from '@angular/core';

/** Estado del menú lateral en pantallas chicas. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  readonly menuAbierto = signal(false);

  alternarMenu(): void { this.menuAbierto.update(v => !v); }
  cerrarMenu(): void { this.menuAbierto.set(false); }
}
