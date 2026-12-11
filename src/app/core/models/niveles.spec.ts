import { limpiarMatricula, sumaMatricula } from './niveles';

describe('niveles', () => {
    it('suma solo los niveles llenos', () => {
        expect(sumaMatricula({ primaria: 100, preprimaria: 20, basico: null })).toBe(120);
        expect(sumaMatricula({})).toBeNull();
    });

    it('limpia la matrícula para la API', () => {
        expect(limpiarMatricula({ primaria: 100.7, basico: null })).toEqual({ primaria: 100 });
    });
});
