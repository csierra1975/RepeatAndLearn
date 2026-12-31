// Which answers of the server count as a use of the web. Only the listed data goes with each: never what the
// person wrote. Apart from usage.ts so that it can be tested without a browser.

export type UsageData = Record<string, string | number | boolean | undefined>;
export interface Counted {
  event: string;
  data?: UsageData;
}

type Rule = [method: string, address: RegExp, (body: any, answer: any) => Counted | null];

const counted = (event: string, data?: UsageData): Counted => ({ event, ...(data && { data }) });
const signedIn = (_body: unknown, answer: any) => (answer?.codeToken ? null : counted('sesion_iniciada'));

const RULES: Rule[] = [
  ['POST', /^\/api\/auth\/register\/confirm$/, () => counted('cuenta_creada')],
  ['POST', /^\/api\/auth\/login(\/code)?$/, signedIn],
  ['POST', /^\/api\/books$/, (body) => counted('lista_creada', { idioma_base: body?.baseLanguage })],
  ['POST', /^\/api\/imports\/[^/]+\/confirm$/, () => counted('importacion_terminada', { motivo: 'bien' })],
  ['POST', /^\/api\/market\/activities\/[^/]+\/copy$/, () => counted('market_copiado', { tipo: 'actividad' })],
  ['POST', /^\/api\/market\/(?!activities\/)[^/]+\/copy$/, () => counted('market_copiado', { tipo: 'lista' })],
  ['PUT', /^\/api\/books\/[^/]+\/market$/, () => counted('market_publicado', { tipo: 'lista' })],
  ['PUT', /^\/api\/activities\/[^/]+\/market$/, () => counted('market_publicado', { tipo: 'actividad' })],
  ['POST', /^\/api\/courses$/, (body) => counted('aprendizaje_creado', { idioma: body?.targetLanguage, nivel: body?.level })],
  ['POST', /^\/api\/runs\/[^/]+\/finish$/, () => counted('practica_terminada', { modo: 'repetir', correccion: true })],
  ['POST', /^\/api\/listens$/, () => counted('practica_terminada', { modo: 'repetir', correccion: false })],
  ['GET', /^\/api\/dictionary$/, (_body, answer) => counted('diccionario_usado', { encontrada: !!answer?.meanings?.length })],
  ['POST', /^\/api\/groups$/, (body) => counted('grupo_creado', { tipo: body?.kind, idioma: body?.language })],
  ['POST', /^\/api\/groups\/[^/]+\/accept$/, () => counted('invitacion_aceptada')],
  ['PUT', /^\/api\/courses\/[^/]+\/plan$/, () => counted('guia_estudio_guardada', { para: 'aprendizaje' })],
  ['PUT', /^\/api\/groups\/[^/]+\/plan$/, () => counted('guia_estudio_guardada', { para: 'grupo' })],
];

export function answered(method: string, url: string, body: unknown, answer: unknown): Counted | null {
  const address = url.split('?')[0]!;
  for (const [wanted, pattern, build] of RULES) if (wanted === method && pattern.test(address)) return build(body, answer);
  return null;
}

/** A refusal for having reached a maximum, or an import that could not be read. */
export function refused(method: string, url: string, status: number, message: string, body: any): Counted | null {
  const address = url.split('?')[0]!;
  if (status === 403 && /tu máximo de|tu cuenta no puede crear/.test(message)) {
    return counted('limite_alcanzado', { limite: address.split('/')[2] });
  }
  if (method === 'POST' && address === '/api/imports' && status >= 400) return counted('importacion_terminada', { motivo: 'fallo', formato: body?.format });
  return null;
}

/** The code of a failure of ours, as the server writes it in its message. */
export const codeIn = (message: unknown) => (typeof message === 'string' ? /\(Código: ([A-Z0-9]{6})\)/.exec(message)?.[1] : undefined);
