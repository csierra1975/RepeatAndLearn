// npm run market: puts in the database the situations of server/content/situations, or brings them up to date.
import { loadSituations, SITUATIONS } from './situations.js';
import { host, openMigrated, pathname } from './terminal.js';

const db = await openMigrated();
try {
  const count = await loadSituations(db, SITUATIONS);
  console.log(`Hecho. El market tiene al día sus ${count} situaciones en la base de datos «${pathname.slice(1)}» de ${host}.`);
} finally {
  await db.end();
}
