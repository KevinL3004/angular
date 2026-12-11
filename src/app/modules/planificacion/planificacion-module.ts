import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PlanificacionPage } from './pages/planificacion-page/planificacion-page';

@NgModule({
  imports: [RouterModule.forChild([{ path: '', component: PlanificacionPage }])],
})
export class PlanificacionModule {}
