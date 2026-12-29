import { randomInt } from 'node:crypto';

/** Error whose message is shown to the person using the app. From 500 up, see `failureMessage`. */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

/** A part of the app is not working: the person is not told which one, nor why. Both go to the log. */
export class ServiceError extends AppError {
  constructor(
    readonly service: string,
    cause: unknown,
    /** What the person can do meanwhile. */
    readonly hint?: string,
  ) {
    super(503, 'No hemos podido completar lo que has pedido.', { cause: cause instanceof Error ? cause : new Error(String(cause)) });
  }
}

/** Without the letters and digits that are mistaken for one another when read aloud or copied. */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Short code the person can quote, to find their failure in the log. */
export const failureCode = () => Array.from({ length: 6 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');

/** What the person reads when the failure is ours, whatever it was. */
export const failureMessage = (code: string, hint?: string) =>
  `No hemos podido completar lo que has pedido. Inténtalo otra vez en un momento.${hint ? ` ${hint}` : ''} (Código: ${code})`;
