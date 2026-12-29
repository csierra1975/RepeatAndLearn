// What the person reads when a service behind the app is down: never which one, nor how to mend it.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it, mock } from 'node:test';
import { ServiceError, failureMessage } from '../src/errors.js';
import { whisperRecognizer } from '../src/recognizer.js';
import { piperSpeech } from '../src/speech.js';

const TECHNICAL = /piper|whisper|contenedor|servidor|http|fetch|\d{3}/i;

describe('messages when a service fails', () => {
  const broken = createServer((_request, response) => response.writeHead(500).end());
  let url = '';
  before(async () => {
    mock.method(console, 'error', () => {});
    await new Promise<void>((resolve) => broken.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(broken.address() as AddressInfo).port}`;
  });
  after(() => {
    mock.restoreAll();
    broken.close();
  });

  // The message names nothing; the service and the cause are kept apart, for the log.
  const friendly = (service: string) => (error: unknown) => {
    assert.ok(error instanceof ServiceError);
    assert.equal(error.service, service);
    assert.ok(error.cause instanceof Error);
    assert.doesNotMatch(error.message, TECHNICAL);
    assert.doesNotMatch(failureMessage('ABCDEF', error.hint), TECHNICAL);
    return true;
  };

  for (const [name, address] of [['answers with an error', () => url], ['does not answer', () => 'http://127.0.0.1:1']] as const) {
    it(`are friendly when it ${name}`, async () => {
      const speech = piperSpeech(address(), join(tmpdir(), 'no-such-audio'));
      await assert.rejects(speech.phonemes('en', ['Hello']), friendly('piper'));
      await assert.rejects(speech.say('en', 'Hello'), friendly('piper'));
      await assert.rejects(whisperRecognizer(address()).transcribe('en', Buffer.from('x')), friendly('whisper'));
    });
  }
});
