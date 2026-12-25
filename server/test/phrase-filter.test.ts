import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { moderatorFrom } from '../src/moderation.js';

describe('moderation providers', () => {
  let answer: object = {};
  const sent: any[] = [];
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    sent.push(JSON.parse(body));
    response.setHeader('content-type', 'application/json').end(JSON.stringify(answer));
  });
  let url = '';
  before(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => void server.close());

  it('are none unless configured, and complain when half configured', () => {
    assert.equal(moderatorFrom({}), null);
    assert.throws(() => moderatorFrom({ MODERATION_PROVIDER: 'openai' }), /MODERATION_API_KEY/);
    assert.throws(() => moderatorFrom({ MODERATION_PROVIDER: 'otro' }), /Unknown/);
  });

  it('counts only the categories that make a phrase inappropriate', async () => {
    const moderator = moderatorFrom({ MODERATION_PROVIDER: 'mistral', MODERATION_API_KEY: 'k', MODERATION_URL: url })!;
    answer = { results: [{ categories: { health: true, law: true } }, { categories: { hate_and_discrimination: true } }] };
    assert.deepEqual(await moderator.flagged(['Me duele', 'x']), [false, true]);
    assert.deepEqual(sent.at(-1).input, ['Me duele', 'x']);
    await assert.rejects(moderator.flagged(['only one']), /every text/);
  });

  it('asks a chat model for one answer per sentence', async () => {
    const moderator = moderatorFrom({ MODERATION_PROVIDER: 'chat', MODERATION_URL: url, MODERATION_MODEL: 'm', MODERATION_NAME: 'N' })!;
    answer = { choices: [{ message: { content: '```json\n{"flagged": [false, true]}\n```' } }] };
    assert.deepEqual(await moderator.flagged(['a', 'b']), [false, true]);
    answer = { choices: [{ message: { content: '{"flagged": ["no"]}' } }] };
    await assert.rejects(moderator.flagged(['a']), /every text/);
  });
});
