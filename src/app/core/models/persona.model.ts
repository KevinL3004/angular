import { Usuario } from './user.model';

export interface Persona {
    id: string;
    nombres: string;
    apellidos: string;
    telefono?: string | null;
    correo?: string | null;
    activo: boolean;
    usuarios?: Usuario[];
}

export interface PersonaDatos {
    nombres: string;
    apellidos?: string;
    telefono?: string;
    correo?: string;
}

export const nombrePersona = (p: Pick<Persona, 'nombres' | 'apellidos'>) =>
    `${p.nombres} ${p.apellidos ?? ''}`.trim();
