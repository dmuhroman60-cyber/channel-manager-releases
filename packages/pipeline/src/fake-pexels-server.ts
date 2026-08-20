import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakePexelsOptions {
  /** Bytes served for every clip download. */
  clip: Uint8Array;
  /** Reported clip length, which becomes `sourceDurationSec` in the timeline. */
  clipDurationSec?: number;
  width?: number;
  height?: number;
}

export interface FakePexels {
  baseUrl: string;
  /** Queries the provider actually searched for. */
  queries: string[];
  downloads: string[];
  close: () => Promise<void>;
}

/**
 * A local stand-in for the Pexels video API, used by tests and by the offline
 * demo render. It speaks the same JSON shape and serves the clip it advertises,
 * so the download path is exercised without a key or an internet connection.
 */
export async function startFakePexels(options: FakePexelsOptions): Promise<FakePexels> {
  const queries: string[] = [];
  const downloads: string[] = [];
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;

  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');

    if (url.pathname === '/videos/search') {
      const query = url.searchParams.get('query') ?? '';
      queries.push(query);
      const address = server.address() as AddressInfo;
      const link = `http://127.0.0.1:${address.port}/clip.webm?q=${encodeURIComponent(query)}`;

      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          videos: [
            {
              id: 4242,
              width,
              height,
              duration: options.clipDurationSec ?? 3,
              url: 'https://www.pexels.com/video/local-fake-4242/',
              user: { name: 'Local Fake' },
              video_files: [
                { id: 1, quality: 'hd', file_type: 'video/mp4', width, height, link },
              ],
            },
          ],
        }),
      );
      return;
    }

    if (url.pathname === '/clip.webm') {
      downloads.push(url.search);
      response.writeHead(200, {
        'content-type': 'video/webm',
        'content-length': String(options.clip.byteLength),
      });
      response.end(Buffer.from(options.clip));
      return;
    }

    response.writeHead(404);
    response.end('not found');
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    queries,
    downloads,
    close: () => new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    ),
  };
}
