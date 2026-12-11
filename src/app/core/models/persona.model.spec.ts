import { nombrePersona } from './persona.model';

describe('nombrePersona', () => {
  it('une nombres y apellidos sin espacios de más', () => {
    expect(nombrePersona({ nombres: 'Ana', apellidos: '' })).toBe('Ana');
    expect(nombrePersona({ nombres: 'Ana', apellidos: 'López' })).toBe('Ana López');
  });
});
