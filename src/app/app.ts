import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SesionService } from './core/services/sesion';
import { TemaService } from './core/services/tema';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  constructor(sesion: SesionService, _tema: TemaService) {
    sesion.iniciar();
  }
}
