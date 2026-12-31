// What is counted of how the web is used, and the only data that can go with it. Anything else is dropped.
export const USAGE_EVENTS = [
  'pagina_vista', 'cuenta_creada', 'sesion_iniciada', 'guia_vista', 'lista_creada', 'importacion_terminada',
  'market_copiado', 'market_publicado', 'aprendizaje_creado', 'practica_empezada', 'practica_terminada',
  'microfono_fallido', 'actividad_terminada', 'ficha_completada', 'repaso_terminado', 'diccionario_usado',
  'grupo_creado', 'invitacion_aceptada', 'guia_estudio_guardada', 'pdf_exportado', 'limite_alcanzado', 'error_mostrado',
] as const;

export const USAGE_PROPERTIES = new Set([
  'idioma', 'idioma_base', 'camino', 'formato', 'tipo', 'nivel', 'modo', 'ritmo', 'correccion', 'motivo', 'familia',
  'encontrada', 'para', 'estilo', 'limite', 'codigo', 'frases',
]);
