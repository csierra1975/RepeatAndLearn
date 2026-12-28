import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Player, type Clock, type Hooks, type Sound } from '../src/app/player.ts';

/** Time only advances when the test says so. */
function setup(rows = 3, hooks: Hooks = {}) {
  let now = 0;
  const pending: { at: number; done: () => void }[] = [];
  const sleep = (seconds: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      const item = { at: now + seconds, done: resolve };
      pending.push(item);
      signal.addEventListener('abort', () => {
        pending.splice(pending.indexOf(item), 1);
        reject(new Error('aborted'));
      });
    });
  const heard: string[] = [];
  const sound: Sound = {
    load: async (url) => ({
      duration: 1,
      play: (signal) => {
        heard.push(url);
        return sleep(1, signal);
      },
    }),
  };
  const clock: Clock = { now: () => now, sleep };
  const failures: unknown[] = [];
  const player = new Player(sound, clock, () => ({ think: 2, calm: 1, rest: 1 }), () => {}, (e) => failures.push(e), hooks);
  player.setTracks(Array.from({ length: rows }, (_, i) => ({ id: `${i}`, source: `es${i}`, target: `en${i}` })));

  async function advance(seconds: number) {
    const end = now + seconds;
    for (;;) {
      await new Promise((resolve) => setImmediate(resolve));
      pending.sort((a, b) => a.at - b.at);
      const next = pending[0];
      if (!next || next.at > end) break;
      now = next.at;
      pending.shift();
      next.done();
    }
    now = end;
  }
  return { player, heard, advance, failures };
}

// listen 1 + turn (2 + 1) + calm 1 + compare 1 + rest 1
const ROW = 8;

describe('player', () => {
  it('plays the whole page in order and stops at the end', async () => {
    const { player, heard, advance, failures } = setup();
    player.togglePage();
    await advance(ROW * 3);
    assert.deepEqual(heard, ['es0', 'en0', 'es1', 'en1', 'es2', 'en2']);
    assert.equal(player.state.playing, false);
    assert.deepEqual(failures, []);
  });

  it('keeps the seconds left of your turn when paused', async () => {
    const { player, heard, advance } = setup();
    player.togglePage();
    await advance(2); // one second into the turn of three
    player.togglePage();
    await advance(100);
    player.togglePage();
    await advance(2.9); // 2 left of the turn, then calm
    assert.deepEqual(heard, ['es0']);
    await advance(0.2);
    assert.deepEqual(heard, ['es0', 'en0']);
  });

  it('repeats a phrase from the start when paused while it sounds', async () => {
    const { player, heard, advance } = setup();
    player.togglePage();
    await advance(0.5);
    player.togglePage();
    player.togglePage();
    await advance(0.5);
    assert.deepEqual(heard, ['es0', 'es0']);
  });

  it('plays one row alone, and then goes on from the next one or from the top', async () => {
    const { player, heard, advance } = setup();
    player.togglePage();
    await advance(ROW + 0.5); // inside row 1
    player.toggleRow(0);
    await advance(ROW * 2);
    assert.deepEqual(heard, ['es0', 'en0', 'es1', 'es0', 'en0']);
    assert.deepEqual([player.state.playing, player.state.single, player.state.index], [false, true, 0]);
    player.playFrom(1);
    await advance(0.5);
    assert.equal(heard.at(-1), 'es1');
    assert.equal(player.state.single, false);
    player.toggleRow(2);
    player.togglePage(); // pauses the single row
    player.togglePage();
    await advance(0.5);
    assert.equal(heard.at(-1), 'es0');
  });

  it('lets the microphone close your turn and reports the end of the page', async () => {
    let finished = 0;
    const { player, heard, advance } = setup(1, {
      turn: (_track, seconds, answer) => {
        assert.deepEqual([seconds, answer], [3, 1]);
        return Promise.resolve(true);
      },
      finished: () => finished++,
    });
    player.togglePage();
    await advance(1.5); // listen 1, then straight to the answer
    assert.deepEqual(heard, ['es0', 'en0']);
    await advance(5);
    assert.equal(finished, 1);
  });

  it('stops when the page or the language changes', async () => {
    const { player, heard, advance } = setup();
    player.togglePage();
    await advance(1);
    player.setTracks([]);
    await advance(100);
    assert.deepEqual(heard, ['es0']);
    assert.deepEqual([player.state.playing, player.state.index], [false, -1]);
  });
});

describe('repeat and failures', () => {
  it('repeats the phrase on screen, not the list', async () => {
    const { player, heard, advance } = setup();
    player.togglePage();
    await advance(ROW + 0.5);
    player.repeat();
    await advance(0.5);
    assert.deepEqual(heard, ['es0', 'en0', 'es1', 'es1']);
  });

  it('rests between phrases of the list, not after one played alone', async () => {
    const { player, advance } = setup();
    player.toggleRow(0);
    await advance(ROW - 1.5); // all of it but the rest
    assert.equal(player.state.playing, false);
  });

  it('tells each phrase gone through', async () => {
    const done: string[] = [];
    const { player, advance } = setup(2, { practised: (track) => done.push(track.id) });
    player.togglePage();
    await advance(ROW * 2);
    assert.deepEqual(done, ['0', '1']);
  });

  it('tries an audio twice before stopping and saying so', async () => {
    let asked = 0;
    let broken = 1;
    const failures: unknown[] = [];
    const clip = { duration: 1, play: () => new Promise<void>(() => {}) };
    const sound: Sound = {
      load: async (url) => {
        if (url !== 'es') return clip;
        // The first time is the preload; the next ones are for the phrase that has to sound.
        if (++asked > 1 && broken-- > 0) throw new Error('no audio');
        return clip;
      },
    };
    const clock: Clock = { now: () => 0, sleep: () => Promise.resolve() };
    const player = new Player(sound, clock, () => ({ think: 0, calm: 0, rest: 0 }), () => {}, (e) => failures.push(e));
    const play = async () => {
      asked = 0;
      player.setTracks([{ id: '0', source: 'es', target: 'en' }]);
      player.togglePage();
      await new Promise((resolve) => setImmediate(resolve));
      return [asked, player.state.playing, failures.length];
    };
    assert.deepEqual(await play(), [3, true, 0]);
    broken = 2;
    assert.deepEqual(await play(), [3, false, 1]);
  });
});

describe('own verdict', () => {
  it('waits for it after the answer, and asks again after a pause', async () => {
    let asked = 0;
    let answer = () => {};
    const { player, heard, advance, failures } = setup(2, {
      rate: (_track, signal) =>
        new Promise<void>((resolve, reject) => {
          asked++;
          answer = resolve;
          signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
        }),
    });
    player.togglePage();
    await advance(100);
    assert.deepEqual([asked, heard], [1, ['es0', 'en0']]);
    player.togglePage();
    player.togglePage();
    await advance(100);
    assert.deepEqual([asked, heard], [2, ['es0', 'en0', 'en0']]);
    answer();
    await advance(100);
    assert.deepEqual(heard, ['es0', 'en0', 'en0', 'es1', 'en1']);
    assert.deepEqual(failures, []);
  });
});
