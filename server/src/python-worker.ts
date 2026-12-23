// A Python process that answers one JSON line per request. Started on first use and again if it dies.
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';

type Reply = { id: number; error?: string; [key: string]: unknown };

export function pythonWorker(python: string, args: string[], name: string) {
  let child: ChildProcessWithoutNullStreams | null = null;
  let lastId = 0;
  const waiting = new Map<number, (reply: Reply) => void>();

  function start() {
    const started = spawn(python, args);
    const fail = (error: string) => {
      if (child === started) child = null;
      for (const [id, done] of waiting) done({ id, error });
      waiting.clear();
    };
    started.on('error', (error) => fail(error.message));
    started.on('exit', (code) => fail(`el proceso ha terminado con código ${code}`));
    started.stdin.on('error', (error) => fail(error.message));
    started.stderr.on('data', (data) => console.error(`[${name}] ${String(data).trimEnd()}`));
    createInterface({ input: started.stdout }).on('line', (line) => {
      try {
        const reply = JSON.parse(line) as Reply;
        waiting.get(reply.id)?.(reply);
        waiting.delete(reply.id);
      } catch {
        console.error(`[${name}] ${line}`);
      }
    });
    return started;
  }

  return {
    call(request: object): Promise<Reply> {
      child ??= start();
      const id = ++lastId;
      return new Promise((resolve, reject) => {
        waiting.set(id, (reply) => {
          if (!reply.error) return resolve(reply);
          console.error(`[${name}] ${reply.error}`);
          reject(new Error(reply.error));
        });
        child!.stdin.write(`${JSON.stringify({ id, ...request })}\n`);
      });
    },
    close() {
      child?.kill();
      child = null;
    },
  };
}
