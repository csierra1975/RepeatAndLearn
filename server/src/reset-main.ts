// npm run reset: asks before leaving every account as if it had just been made (see reset.ts).
import { createInterface } from 'node:readline';
import { openDb } from './db.js';
import { startAgain, whatGoes } from './reset.js';

const address = process.env['DATABASE_URL'] || 'postgres://repeat:repeat@localhost:5440/repeat';
const { host, pathname } = new URL(address);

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

const db = await openDb(address).catch((error: { code?: string }) => {
  if (error.code !== 'ECONNREFUSED') throw error;
  console.error(`No hay ninguna base de datos en ${host}. Arráncala con: npm run services`);
  process.exit(1);
});
try {
  const { accounts, things } = await whatGoes(db);
  console.log(`\nEmpezar de cero en la base de datos «${pathname.slice(1)}» de ${host}\n`);
  console.log('Se va a borrar, de todas las cuentas:');
  for (const [name, count] of things) console.log(`  ${String(count).padStart(7)}  ${name}`);
  console.log(`
Se queda:
  - Las cuentas (${accounts}), con su contraseña, su nick, sus idiomas, sus ajustes y sus permisos.
  - Las situaciones, actividades y fichas que trae la aplicación, en el market.

No se puede deshacer. Para poder volver atrás, haz antes una copia con: npm run backup
Si la aplicación está en marcha, párala antes de seguir.
`);
  if ((await ask('Escribe BORRAR para seguir: ')) === 'BORRAR') {
    await startAgain(db);
    console.log('\nHecho. Todas las cuentas empiezan de cero.');
  } else {
    console.log('\nNo se ha borrado nada.');
    process.exitCode = 1;
  }
} finally {
  await db.end();
}
