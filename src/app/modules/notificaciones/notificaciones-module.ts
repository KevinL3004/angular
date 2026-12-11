import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AvisoList } from './pages/aviso-list/aviso-list';

const routes: Routes = [{ path: '', component: AvisoList }];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class NotificacionesModule { }
