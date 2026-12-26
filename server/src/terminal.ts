// What the commands launched by hand share: npm run reset and npm run market.
import { openDb } from './db.js';

const address = process.env['DATABASE_URL'] || 'postgres://repeat:repeat@localhost:5440/repeat';
export const { host, pathname } = new URL(address);

export const openFromTerminal = () =>
  openDb(address).catch((error: { code?: string }) => {
    if (error.code !== 'ECONNREFUSED') throw error;
    console.error(`No hay ninguna base de datos en ${host}. Arráncala con: npm run services`);
    process.exit(1);
  });
