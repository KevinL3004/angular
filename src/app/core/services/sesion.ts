import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { AuthService, CLAVE_ACTIVIDAD, datosToken } from './auth';

const REVISAR_CADA_MS = 20 * 1000;
const RENOVAR_DESPUES_MS = 5 * 60 * 1000;   // el token se renueva si tiene más de 5 minutos
const ACTIVO_RECIENTE_MS = 5 * 60 * 1000;   // ...y la persona hizo algo en los últimos 5
const GUARDAR_ACTIVIDAD_CADA_MS = 10 * 1000;
const EVENTOS = ['pointerdown', 'keydown', 'mousemove', 'wheel', 'touchstart', 'scroll'];

// Cierra la sesión tras 15 minutos sin usar el sistema y la mantiene viva mientras se usa.
// La actividad se guarda en localStorage para que todas las pestañas cuenten igual.
@Injectable({ providedIn: 'root' })
export class SesionService implements OnDestroy {
  private intervalo?: ReturnType<typeof setInterval>;
  private ultimaGuardada = 0;
  private renovando = false;
  private readonly alUsar = () => this.usar();
  private readonly alVolver = () => { if (document.visibilityState === 'visible') this.revisar(); };
  private readonly alCambiarOtraPestana = (e: StorageEvent) => {
    if (e.key === 'access_token' || e.key === null) this.zone.run(() => this.auth.sincronizar());
  };

  constructor(private auth: AuthService, private zone: NgZone) {}

  iniciar(): void {
    if (this.intervalo) return;
    this.zone.runOutsideAngular(() => {
      EVENTOS.forEach(e => window.addEventListener(e, this.alUsar, { passive: true, capture: true }));
      document.addEventListener('visibilitychange', this.alVolver);
      window.addEventListener('storage', this.alCambiarOtraPestana);
      this.intervalo = setInterval(() => this.revisar(), REVISAR_CADA_MS);
    });
    this.revisar();
  }

  ngOnDestroy(): void {
    EVENTOS.forEach(e => window.removeEventListener(e, this.alUsar, { capture: true }));
    document.removeEventListener('visibilitychange', this.alVolver);
    window.removeEventListener('storage', this.alCambiarOtraPestana);
    clearInterval(this.intervalo);
  }

  private usar(): void {
    const ahora = Date.now();
    if (!this.auth.loggedIn() || ahora - this.ultimaGuardada < GUARDAR_ACTIVIDAD_CADA_MS) return;
    this.ultimaGuardada = ahora;
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora));
  }

  revisar(ahora = Date.now()): void {
    const token = this.auth.token();
    if (!token) return;
    if (this.auth.inactivoDemasiado(ahora)) {
      this.zone.run(() => this.auth.logout('inactividad'));
      return;
    }
    const d = datosToken(token);
    const edad = d ? ahora - d.iat * 1000 : Infinity;
    const activo = ahora - this.auth.ultimaActividad() < ACTIVO_RECIENTE_MS;
    if (edad >= RENOVAR_DESPUES_MS && activo && !this.renovando) {
      this.renovando = true;
      this.auth.renovar().subscribe({
        complete: () => { this.renovando = false; },
        error: () => { this.renovando = false; }, // si el token ya no sirve, el interceptor cierra la sesión
      });
    }
  }
}
