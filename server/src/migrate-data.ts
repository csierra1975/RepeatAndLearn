// npm run migrar:datos: puts the situations in the market and, after asking, leaves every account as if it had
// just been made (migrations/datos.sql).
import { createInterface } from 'node:readline';
import { emptyAccounts, whatGoes } from './data-migration.js';
import { loadSituations, SITUATIONS } from './situations.js';
import { host, openMigrated, pathname } from './terminal.js';

/** What is written, or nothing if there is nobody to write it. */
const ask = (question: string) =>
  new Promise<string>((resolve) => {
    const input = createInterface({ input: process.stdin, output: process.stdout });
    input.once('close', () => resolve(''));
    input.question(question, (answer) => {
      resolve(answer.trim());
      input.close();
    });
  });

const db = await openMigrated();
try {
  const { accounts, things } = await whatGoes(db);
  console.log(`\nMigración de datos de la base de datos «${pathname.slice(1)}» de ${host}\n`);
  console.log('Se va a borrar, de todas las cuentas:');
  for (const [name, count] of things) console.log(`  ${String(count).padStart(7)}  ${name}`);
  console.log(`
Se queda:
  - Las cuentas (${accounts}), con su contraseña, su nick, sus idiomas, sus ajustes y sus permisos.
  - Las situaciones, actividades y fichas que trae la aplicación, en el market. Las situaciones se cargan ahora.

No se puede deshacer. Para poder volver atrás, haz antes una copia con: npm run backup
Si la aplicación está en marcha, párala antes de seguir.
`);
  if ((await ask('Escribe BORRAR para seguir: ')) === 'BORRAR') {
    // First, so that if it fails nothing has been deleted.
    const count = await loadSituations(db, SITUATIONS);
    await emptyAccounts(db);
    console.log(`\nHecho. El market tiene ${count} situaciones y todas las cuentas empiezan de cero.`);
  } else {
    console.log('\nNo se ha borrado nada.');
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
