import type { JsonCompletionRequest, LlmProvider } from '@avp/core';

export interface OpenAiLlmOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

/**
 * Minimal OpenAI chat-completions adapter. We ask for a JSON object and rely on
 * the caller's zod schema as the real contract, retrying once with the validation
 * error fed back to the model.
 */
export class OpenAiLlmProvider implements LlmProvider {
  readonly name = 'openai';
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(options: OpenAiLlmOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? 'gpt-4o-mini';
    this.baseUrl = (options.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  }

  async completeJson<T>(request: JsonCompletionRequest<T>): Promise<T> {
    let userMessage = request.user;

    for (let attempt = 0; attempt < 2; attempt++) {
      const raw = await this.chat(request.system, userMessage, request.temperature ?? 0.4);
      const parsed = request.schema.safeParse(safeJsonParse(raw));
      if (parsed.success) return parsed.data;

      if (attempt === 1) {
        throw new Error(`OpenAI response failed schema validation: ${parsed.error.message}`);
      }
      userMessage =
        `${request.user}\n\nYour previous answer was rejected by the schema validator:\n` +
        `${parsed.error.message}\n\nReturn corrected JSON only.`;
    }

    throw new Error('unreachable');
  }

  private async chat(system: string, user: string, temperature: number): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI request failed (${response.status}): ${await response.text()}`);
    }

    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error('OpenAI returned an empty completion');
    return content;
  }
}

function safeJsonParse(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new Error(`OpenAI did not return valid JSON: ${raw.slice(0, 200)}`);
  }
}
