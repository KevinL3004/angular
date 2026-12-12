import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CuadrePage } from './pages/cuadre-page/cuadre-page';

const routes: Routes = [{ path: '', component: CuadrePage }];

@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class CuadreModule { }
