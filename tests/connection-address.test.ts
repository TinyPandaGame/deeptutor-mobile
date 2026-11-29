import test from 'node:test';
import assert from 'node:assert/strict';
import { connection, scannedConnection } from '../src/lib/connection.ts';

test('short addresses infer LAN HTTP and public HTTPS without changing explicit schemes', () => {
  for (const [input, output] of [
    ['192.168.1.20:3782', 'http://192.168.1.20:3782'],
    ['tutor.local:3782', 'http://tutor.local:3782'],
    ['[fd00::20]:3782', 'http://[fd00::20]:3782'],
    [' study.example.com ', 'https://study.example.com'],
    ['study.example.com:8443', 'https://study.example.com:8443'],
    ['https://192.168.1.20:3782', 'https://192.168.1.20:3782'],
  ]) assert.equal(connection(input, 'server').origin, output);
});

test('short addresses retain credential, public cleartext, loopback and path boundaries', () => {
  for (const input of ['localhost:3782', '127.1:3782', '[::1]:3782', '//evil.test',
    'user:password@example.com', 'study.example.com/api', 'study.example.com?x=y',
    'http://study.example.com', 'ftp://192.168.1.1', 'study.example.com\\evil',
    'study.example.com\n.evil', '192.168.fake.com:3782/path'])
    assert.throws(() => connection(input, 'server'), input);
});

const qr = (origin: string, kind: string) => `deeptutor://connect?kind=${kind}&origin=${encodeURIComponent(origin)}`;

test('desktop connection QR codes fill the encoded mode and canonical service origin', () => {
  assert.deepEqual(scannedConnection(qr('http://192.168.1.20:3782', 'computer'), 'server'), {
    origin: 'http://192.168.1.20:3782', kind: 'computer',
  });
  assert.deepEqual(scannedConnection(qr('https://tutor.example.com:8443/', 'server'), 'computer'), {
    origin: 'https://tutor.example.com:8443', kind: 'server',
  });
  assert.deepEqual(scannedConnection('http://[fd00::20]:3782', 'computer'), {
    origin: 'http://[fd00::20]:3782', kind: 'computer',
  });
});

test('connection QR codes reject unexpected actions, unsafe destinations and ambiguous parameters', () => {
  const knownQr = qr('https://tutor.example.com', 'server');
  for (const payload of [
    'tutor.example.com', 'deeptutor-mobile://login', qr('https://tutor.example.com', 'account'),
    'deeptutor://connect?kind=server', `${knownQr}&kind=computer`, `${knownQr}&token=not-allowed`,
    `${knownQr}#other`, 'deeptutor://connect?kind=server&origin=%', knownQr.replace('?', '??'),
    qr('http://tutor.example.com', 'server'), qr('http://127.1:3782', 'computer'),
    qr('https://learner:password@tutor.test', 'server'), qr('https://@tutor.example.com', 'server'),
    qr('https://tutor.example.com/api', 'server'), qr('https://tutor.example.com/./', 'server'),
    qr('https://tutor.example.com?', 'server'), qr('https://tutor.example.com#', 'server'),
    qr('https://tutor.example.com\\', 'server'), 'x'.repeat(769),
  ]) assert.throws(() => scannedConnection(payload, 'server'), payload);
});
