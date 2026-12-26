// npm run bd:escribir-datos: writes database/datos.sql, what comes with the app, from the files of server/content/situations.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { situationsSql } from './situations.js';

export const dataSql = async () => `-- What comes with the app: the situations of the market. Written by «npm run bd:escribir-datos» from
-- server/content/situations: change those files, not this one. Activities and fichas are read from their files.

${await situationsSql(fileURLToPath(new URL('../content/situations', import.meta.url)))}`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(new URL('../database/datos.sql', import.meta.url), await dataSql());
}
