// npm run market: puts in the database the situations of server/content/situations, or brings them up to date.
import { fileURLToPath } from 'node:url';
import { loadSituations } from './situations.js';
import { host, openFromTerminal, pathname } from './terminal.js';

const db = await openFromTerminal();
try {
  const count = await loadSituations(db, fileURLToPath(new URL('../content/situations', import.meta.url)));
  console.log(`Hecho. El market tiene al día sus ${count} situaciones en la base de datos «${pathname.slice(1)}» de ${host}.`);
} finally {
  await db.end();
}
