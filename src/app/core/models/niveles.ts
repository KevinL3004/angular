export const NIVELES = ['inicial', 'preprimaria', 'primaria', 'basico', 'diversificado'] as const;
export type Nivel = (typeof NIVELES)[number];

export const NIVEL_LABELS: Record<Nivel, string> = {
    inicial: 'Inicial',
    preprimaria: 'Preprimaria',
    primaria: 'Primaria',
    basico: 'Básico',
    diversificado: 'Diversificado',
};

/** Suma la matrícula por nivel; devuelve null si no se llenó ningún nivel. */
export function sumaMatricula(niveles: Partial<Record<Nivel, number | null>>): number | null {
    const valores = Object.values(niveles).filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));
    return valores.length ? valores.reduce((a, b) => a + b, 0) : null;
}

/** Deja solo los niveles con un número, para mandar a la API. */
export function limpiarMatricula(niveles: Partial<Record<Nivel, number | null>>): Record<string, number> {
    const salida: Record<string, number> = {};
    for (const nivel of NIVELES) {
        const v = niveles[nivel];
        if (typeof v === 'number' && !Number.isNaN(v)) salida[nivel] = Math.trunc(v);
    }
    return salida;
}
