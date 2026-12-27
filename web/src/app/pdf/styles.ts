/** The looks a person can choose for their PDF documents. */
export type PdfStyle = 'clasico' | 'banda' | 'dibujo' | 'calle';

export const PDF_STYLES: { id: PdfStyle; name: string }[] = [
  { id: 'clasico', name: 'Clásico' },
  { id: 'banda', name: 'Banda' },
  { id: 'dibujo', name: 'Dibujo' },
  { id: 'calle', name: 'Calle' },
];
