import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { CONSENT_VERSION } from '../../src/core/consent.ts';

/**
 * Runs against any deployment. Point it at real services, or at an H5 that proxies to them:
 *   API_ORIGIN=https://staging.example.com CONTRACT_REAL=1 npm run test:contract
 */
export const ORIGIN = process.env.API_ORIGIN ?? 'http://127.0.0.1:8000';
export const IS_MOCK = !process.env.CONTRACT_REAL;

export interface Reply<T = any> {
  status: number;
  body: T;
}

export async function call<T = any>(
  method: string,
  path: string,
  o: { body?: unknown; token?: string; key?: string; ns?: string; raw?: BodyInit; type?: string } = {},
): Promise<Reply<T>> {
  const res = await fetch(ORIGIN + path, {
    method,
    headers: {
      ...(o.body !== undefined && { 'Content-Type': 'application/json' }),
      ...(o.type && { 'Content-Type': o.type }),
      ...(o.token && { Authorization: `Bearer ${o.token}` }),
      ...(o.key && { 'Idempotency-Key': o.key }),
      ...(o.ns && { 'X-Mock-Namespace': o.ns }),
    },
    body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)),
  });
  return { status: res.status, body: (await res.json()) as T };
}

export interface Person {
  token: string;
  sessionId: string;
  candidateId: string;
  ns: string;
  say: (text: string, key?: string) => Promise<Reply>;
  api: (method: string, path: string, body?: unknown, key?: string) => Promise<Reply>;
}

export async function applicant(ns: string = randomUUID()): Promise<Person> {
  const consent_at = new Date().toISOString();
  const consent = await call('POST', '/api/v1/consents', {
    body: { consent_version: CONSENT_VERSION, consent_at, source_channel: 'contract_test' },
  });
  assert.equal(consent.status, 201);
  const session = await call('POST', '/api/v1/agent/sessions', {
    ns,
    body: { consent_id: consent.body.consent_id, consent_version: CONSENT_VERSION, consent_at, source_channel: 'contract_test' },
  });
  assert.equal(session.status, 201);
  const token: string = session.body.session_token ?? session.body.session_id;
  const sessionId: string = session.body.session_id;
  const api: Person['api'] = (method, path, body, key) => call(method, `/api/v1${path}`, { body, token, key, ns });
  return {
    token,
    sessionId,
    candidateId: session.body.candidate_id,
    ns,
    api,
    say: (text, key) => api('POST', `/agent/sessions/${sessionId}/messages`, { text }, key),
  };
}

export const SEVEN = ['王小明', '1991年5月', '东湖街道', '全职', '有', '马上可以', '1 到 3 年'];

export async function registered(ns?: string): Promise<Person> {
  const person = await applicant(ns);
  for (const text of SEVEN) await person.say(text);
  return person;
}

/** Validates live responses against docs/openapi.json, the interface this H5 was built for. */
export async function schemas() {
  const doc = JSON.parse(await readFile(new URL('../../docs/openapi.json', import.meta.url), 'utf8'));
  const ajv = new Ajv2020({ strict: false, validateFormats: false });
  ajv.addSchema(doc, 'api');
  return {
    doc,
    check(name: string, value: unknown) {
      const validate = ajv.getSchema(`api#/components/schemas/${name}`);
      assert.ok(validate, `schema ${name} is published`);
      assert.ok(validate(value), `${name}: ${ajv.errorsText(validate.errors)}`);
    },
  };
}

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
