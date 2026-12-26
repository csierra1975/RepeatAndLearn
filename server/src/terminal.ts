// Opening the database from what is launched in a terminal: the app and its migrations.
import { connect, openDb, TablesOutdated, type Db } from './db.js';

const address = process.env['DATABASE_URL'] || 'postgres://repeat:repeat@localhost:5440/repeat';
export const { host, pathname } = new URL(address);

function explain(error: { code?: string }): never {
  if (error instanceof TablesOutdated) console.error('Falta la migración de las tablas. Lánzala con: npm run migrar:tablas');
  else if (error.code === 'ECONNREFUSED') console.error(`No hay ninguna base de datos en ${host}. Arráncala con: npm run services`);
  else throw error;
  process.exit(1);
}

/** The database, as long as its tables are up to date. */
export const openMigrated = (): Promise<Db> => connect(address).catch(explain);
/** The database, after bringing its tables up to date. */
export const migrateAndOpen = (): Promise<Db> => openDb(address).catch(explain);
