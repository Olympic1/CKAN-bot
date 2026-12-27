const BLOCK = 512;

export interface TarFile {
  path: string;
  content: Buffer;
}

/** Reads the files of an uncompressed tar archive one by one, so the archive never has to fit in memory. */
export async function* readTar(chunks: AsyncIterable<Uint8Array>): AsyncGenerator<TarFile> {
  const source = chunks[Symbol.asyncIterator]();
  let buffer = Buffer.alloc(0);
  const read = async (size: number): Promise<Buffer> => {
    const parts = [buffer];
    let length = buffer.length;
    while (length < size) {
      const { done, value } = await source.next();
      if (done) throw new Error('The archive ends too early.');
      parts.push(Buffer.from(value));
      length += value.length;
    }
    if (parts.length > 1) buffer = Buffer.concat(parts);
    const result = buffer.subarray(0, size);
    buffer = buffer.subarray(size);
    return result;
  };

  let longPath: string | undefined;
  while (true) {
    const header = await read(BLOCK);
    const text = (start: number, length: number) => header.toString('utf8', start, start + length).replace(/\0.*$/s, '');
    // The archive ends with empty blocks.
    if (header.every(byte => byte === 0)) return;

    const size = parseInt(text(124, 12), 8) || 0;
    const content = (await read(Math.ceil(size / BLOCK) * BLOCK)).subarray(0, size);
    const type = text(156, 1);

    if (type === 'x') {
      // Holds the path of the next file, if it doesn't fit in the header.
      longPath = /^\d+ path=(.*)$/m.exec(content.toString('utf8'))?.[1];
    } else if (type !== 'g') {
      const prefix = text(345, 155);
      const path = longPath ?? (prefix ? `${prefix}/` : '') + text(0, 100);
      longPath = undefined;
      if (type === '0' || type === '') yield { path, content };
    }
  }
}
