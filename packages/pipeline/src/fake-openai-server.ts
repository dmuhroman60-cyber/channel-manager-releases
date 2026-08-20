import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeOpenAiReply {
  /** Body returned as the assistant message. Usually a JSON plan. */
  content: string;
  finishReason?: string;
  status?: number;
}

export interface FakeOpenAiOptions {
  /** One entry per request; the last is reused once exhausted. */
  replies: FakeOpenAiReply[];
}

export interface FakeOpenAiRequest {
  model: string;
  system: string;
  user: string;
  authorization: string;
}

export interface FakeOpenAi {
  baseUrl: string;
  requests: FakeOpenAiRequest[];
  close: () => Promise<void>;
}

/**
 * A local stand-in for the OpenAI chat-completions API.
 *
 * It exists so the real `OpenAiLlmProvider` can be exercised over real HTTP -
 * headers, JSON envelope, `finish_reason`, retries - without a key or a network.
 * It says nothing about whether a model makes good editorial choices; it proves
 * the plumbing around the model is correct.
 */
export async function startFakeOpenAi(options: FakeOpenAiOptions): Promise<FakeOpenAi> {
  const requests: FakeOpenAiRequest[] = [];

  const server: Server = createServer((request, response) => {
    if (!request.url?.endsWith('/chat/completions')) {
      response.writeHead(404);
      response.end('not found');
      return;
    }

    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        model: string;
        messages: Array<{ role: string; content: string }>;
      };

      requests.push({
        model: body.model,
        system: body.messages.find((m) => m.role === 'system')?.content ?? '',
        user: body.messages.find((m) => m.role === 'user')?.content ?? '',
        authorization: request.headers.authorization ?? '',
      });

      const reply =
        options.replies[Math.min(requests.length - 1, options.replies.length - 1)]!;

      if (reply.status && reply.status !== 200) {
        response.writeHead(reply.status, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ error: { message: 'fake failure' } }));
        return;
      }

      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(
        JSON.stringify({
          id: 'chatcmpl-fake',
          object: 'chat.completion',
          model: body.model,
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: reply.content },
              finish_reason: reply.finishReason ?? 'stop',
            },
          ],
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}/v1`,
    requests,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}
