// AGPL-3.0-only - Clean-room implementation for ecbyts-zero.
import { FO2003_SOURCE } from './historicalBlindSpotScene.ts';

// Interoperability with the open ECBT type-C envelope; this reader accepts only the published FO2003 v13.
function hex32(bytes: Uint8Array): string {
  let crc = 0xffffffff;
  for (const octet of bytes) {
    crc ^= octet;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}
function readBase64Url(field: string): Uint8Array<ArrayBuffer> {
  const decoded = atob(field.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(decoded.length);
  for (let i = 0; i < decoded.length; i++) bytes[i] = decoded.charCodeAt(i);
  return bytes;
}
async function fingerprint(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (x) => x.toString(16).padStart(2, '0')).join('');
}
export async function readExactBytes(
  stream: ReadableStream<Uint8Array>,
  length: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const bytes = new Uint8Array(length);
  const reader = stream.getReader();
  let offset = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      if (chunk.value.byteLength > length - offset) {
        await reader.cancel();
        throw Error('O arquivo ultrapassa o tamanho publicado.');
      }
      bytes.set(chunk.value, offset);
      offset += chunk.value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  if (offset !== length) throw Error('O arquivo recebido está incompleto.');
  return bytes;
}

export async function decodeHistoricalTransport(
  transport: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  if (
    transport.byteLength !== FO2003_SOURCE.transportBytes ||
    (await fingerprint(transport)) !== FO2003_SOURCE.transportSha256
  ) {
    throw Error('O arquivo difere da publicação original.');
  }
  const text = new TextDecoder('utf-8', { fatal: true }).decode(transport);
  const header = /^ECBT\.C0000001-[A-Za-z0-9_]{5}-([A-Za-z0-9_-]{11})-([\da-f]{8})-/.exec(text);
  const footer = '-1000000C.TBCE';
  if (!header || !text.endsWith(footer)) throw Error('Cabeçalho do formato histórico inválido.');
  const salt = readBase64Url(header[1]!);
  const compressed = readBase64Url(text.slice(header[0].length, -footer.length));
  if (salt.byteLength !== 8 || hex32(compressed) !== header[2])
    throw Error('O bloco de transporte está corrompido.');
  for (let i = 0; i < compressed.length; i++)
    compressed[i] = compressed[i]! ^ salt[i % salt.length]!;
  const output = await readExactBytes(
    new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
    FO2003_SOURCE.decodedBytes,
  );
  if ((await fingerprint(output)) !== FO2003_SOURCE.decodedSha256)
    throw Error('O conteúdo do cenário difere do original.');
  return output;
}
