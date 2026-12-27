import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { readCatalog } from '../src/sources/catalog.ts';
import { readTar } from '../src/tar.ts';

function entry(path: string, content: string, type = '0'): Buffer {
  const body = Buffer.from(content);
  const header = Buffer.alloc(512);
  header.write(path, 0, 100);
  header.write(body.length.toString(8).padStart(11, '0'), 124);
  header.write(type, 156);
  return Buffer.concat([header, body, Buffer.alloc((512 - body.length % 512) % 512)]);
}

const end = Buffer.alloc(1024);
const ckan = (version: string, author: string | string[]) => JSON.stringify({ name: `Mod ${version}`, version, author });

async function* inPieces(archive: Buffer, size: number) {
  for (let i = 0; i < archive.length; i += size) yield archive.subarray(i, i + size);
}

test('files are read whole, however the archive arrives', async () => {
  const long = `${'folder/'.repeat(20)}é.txt`;
  const archive = Buffer.concat([
    entry('global', '52 comment=abc\n', 'g'), entry('folder/', '', '5'), entry('a.txt', 'x'.repeat(512)), entry('empty.txt', ''),
    entry('header', `${Buffer.byteLength(long) + 10} path=${long}\n`, 'x'), entry('shortened', 'long'), entry('b.txt', 'é'), end
  ]);

  for (const size of [1, 100, 512, 1000, archive.length]) {
    const files: [string, string][] = [];
    for await (const { path, content } of readTar(inPieces(archive, size))) files.push([path, content.toString('utf8')]);
    assert.deepEqual(files, [['a.txt', 'x'.repeat(512)], ['empty.txt', ''], [long, 'long'], ['b.txt', 'é']]);
  }
});

test('an incomplete archive is refused', async () => {
  const archive = entry('a.txt', 'x'.repeat(600)).subarray(0, 700);
  await assert.rejects(async () => { for await (const file of readTar(inPieces(archive, 100))) void file; }, /ends too early/);
});

test('the list has every version of a mod, newest first', async () => {
  const archive = Buffer.concat([
    entry('meta/README.md', 'text'), entry('meta/builds.json', '{}'),
    entry('meta/A/A-1.10.ckan', ckan('1.10', 'Jeb')), entry('meta/A/A-1.9.ckan', ckan('1.9', 'Bill')),
    entry('meta/B/B-1.ckan', '{broken'), entry('meta/B/B-1-0.1.ckan', ckan('1:0.1', ['Bob', 'Val'])), entry('meta/B/B-5.ckan', ckan('5', 'Bob')), end
  ]);
  const games = { min: undefined, max: undefined };
  assert.deepEqual(await readCatalog(new Response(gzipSync(archive)), 'ksp'), [
    {
      id: 'A', game: 'ksp', name: 'Mod 1.10', authors: ['Jeb'],
      versions: [{ version: '1.10', file: 'A-1.10.ckan', games }, { version: '1.9', file: 'A-1.9.ckan', games }]
    },
    {
      id: 'B', game: 'ksp', name: 'Mod 1:0.1', authors: ['Bob', 'Val'],
      versions: [{ version: '1:0.1', file: 'B-1-0.1.ckan', games }, { version: '5', file: 'B-5.ckan', games }]
    }
  ]);
});

test('a download that breaks off is an error, and does not crash the bot', async () => {
  const archive = gzipSync(Buffer.concat([entry('meta/A/A-1.ckan', ckan('1', 'Jeb')), end]));
  await assert.rejects(readCatalog(new Response(archive.subarray(0, 40)), 'ksp'));
  await assert.rejects(readCatalog(new Response('not an archive'), 'ksp'));

  const interrupted = new ReadableStream({
    start(controller) { controller.enqueue(new Uint8Array(archive.subarray(0, 40))); },
    pull(controller) { controller.error(new Error('disconnected')); }
  });
  await assert.rejects(readCatalog(new Response(interrupted), 'ksp'), /disconnected/);
});
