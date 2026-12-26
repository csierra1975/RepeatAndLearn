// npm run migrar:tablas: creates the tables and columns that are missing (migrations/tablas.sql).
import { startLibraries } from './library.js';
import { host, migrateAndOpen, pathname } from './terminal.js';

const db = await migrateAndOpen();
try {
  await startLibraries(db);
  console.log(`Hecho. Las tablas de la base de datos «${pathname.slice(1)}» de ${host} están al día.`);
} finally {
  await db.end();
}
