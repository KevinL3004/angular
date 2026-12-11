import { Injectable, signal } from '@angular/core';

export type Tema = 'claro' | 'oscuro' | 'sistema';
const CLAVE = 'tema';
const ORDEN: Tema[] = ['sistema', 'claro', 'oscuro'];

// Modo claro, oscuro o el del sistema. index.html aplica el guardado antes de dibujar.
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = signal<Tema>(leer());

  constructor() { aplicar(this.tema()); }

  elegir(t: Tema): void {
    this.tema.set(t);
    try { localStorage.setItem(CLAVE, t); } catch { /* sin almacenamiento */ }
    aplicar(t);
  }

  siguiente(): void {
    this.elegir(ORDEN[(ORDEN.indexOf(this.tema()) + 1) % ORDEN.length]);
  }
}

function leer(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'claro' || t === 'oscuro' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
}

function aplicar(t: Tema): void {
  const html = document.documentElement;
  if (t === 'sistema') html.removeAttribute('data-theme');
  else html.setAttribute('data-theme', t === 'oscuro' ? 'dark' : 'light');
}
