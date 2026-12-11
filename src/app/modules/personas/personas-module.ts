import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PersonaList } from './pages/persona-list/persona-list';

@NgModule({
  imports: [RouterModule.forChild([{ path: '', component: PersonaList }])],
})
export class PersonasModule {}
