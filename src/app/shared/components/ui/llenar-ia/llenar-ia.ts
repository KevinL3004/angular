import { ChangeDetectionStrategy, Component, DestroyRef, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { IaService, LlenadoIa } from '../../../../core/services/ia';

type Estado = 'eleccion' | 'leyendo' | 'listo' | 'error' | 'manual';

// Caja al inicio de un formulario: "Llenar con un documento" o "Llenar a mano".
// La IA llena lo que encuentra; lo que no aparece se lista para que la persona lo complete.
@Component({
  selector: 'app-llenar-ia',
  standalone: true,
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './llenar-ia.html',
  styleUrl: './llenar-ia.scss',
})
export class LlenarIa implements OnInit {
  @Input({ required: true }) formulario!: string;
  @Output() llenado = new EventEmitter<LlenadoIa['campos']>();

  private readonly ia = inject(IaService);
  private readonly destroyRef = inject(DestroyRef);
  private lectura?: Subscription;

  readonly visible = signal(false);
  readonly estado = signal<Estado>('eleccion');
  readonly documento = signal('');
  readonly mensaje = signal('');
  readonly faltan = signal<string[]>([]);
  readonly archivo = signal('');

  ngOnInit(): void {
    this.ia.disponibles().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(d => {
      const f = d.formularios.find(x => x.clave === this.formulario);
      this.visible.set(d.configurada && !!f);
      this.documento.set(f?.documento ?? '');
    });
  }

  elegir(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0];
    input.value = '';
    if (!archivo) return;
    if (archivo.size > 20 * 1024 * 1024) {
      this.fallar('El documento pesa más de 20 MB; divídelo o llena a mano.');
      return;
    }
    this.archivo.set(archivo.name);
    this.estado.set('leyendo');
    this.lectura?.unsubscribe();
    this.lectura = this.ia.llenar(this.formulario, archivo).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: r => {
        const datos = r.data ?? { campos: {}, faltan: [] };
        this.llenado.emit(datos.campos);
        this.faltan.set(datos.faltan);
        this.mensaje.set(r.mensaje);
        this.estado.set('listo');
      },
      error: e => this.fallar(e?.error?.mensaje ?? 'No se pudo leer el documento. Puedes llenarlo a mano.'),
    });
  }

  manual(): void {
    this.lectura?.unsubscribe();
    this.estado.set('manual');
  }

  usarDocumento(): void {
    this.estado.set('eleccion');
  }

  private fallar(texto: string): void {
    this.mensaje.set(texto);
    this.estado.set('error');
  }
}
