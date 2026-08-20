import type { JsonCompletionRequest, LlmProvider } from '@avp/core';

export interface OpenAiLlmOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  /** Attempts in total, including the first. */
  maxAttempts?: number;
  /** Injection point for tests. */
  fetchImpl?: typeof fetch;
  onWarn?: (message: string) => void;
}

interface ChatResult {
  content: string;
  /** `length` means the model hit the output limit and the JSON is truncated. */
  finishReason: string | null;
}

/** Enough for the model to fix itself; not enough to swamp the retry prompt. */
const MAX_VALIDATION_ISSUES = 8;

/**
 * Minimal OpenAI chat-completions adapter. We ask for a JSON object and rely on
 * the caller's zod schema as the real contract, retrying with the validation
 * error fed back to the model.
 */
export class OpenAiLlmProvider implements LlmProvider {
  readonly name = 'openai';

  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly maxAttempts: number;
  private readonly fetchImpl: typeof fetch;
  private readonly onWarn: (message: string) => void;

  constructor(options: OpenAiLlmOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? 'gpt-4o-mini';
    this.baseUrl = (options.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    this.maxAttempts = options.maxAttempts ?? 3;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.onWarn = options.onWarn ?? (() => {});
  }

  async completeJson<T>(request: JsonCompletionRequest<T>): Promise<T> {
    let userMessage = request.user;
    let lastError = 'unknown';

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      const result = await this.chat(request.system, userMessage, request.temperature ?? 0.4);

      // A truncated completion is not a malformed model response - it is an
      // output-limit problem, and saying so saves a long debugging detour.
      if (result.finishReason === 'length') {
        throw new Error(
          'OpenAI truncated the response at the output-token limit. The plan is too ' +
            'large for this model: shorten the script, or raise the model\'s output limit.',
        );
      }

      const json = tryParseJson(result.content);
      if (!json.ok) {
        // Malformed JSON is the most likely failure on a large plan, so it
        // retries like any other - the previous version threw immediately.
        lastError = json.error;
        this.onWarn(`openai: ${json.error} (attempt ${attempt}/${this.maxAttempts})`);
        userMessage = `${request.user}\n\nYour previous answer was not valid JSON: ${json.error}\nReturn a single valid JSON object and nothing else.`;
        continue;
      }

      const parsed = request.schema.safeParse(json.value);
      if (parsed.success) return parsed.data;

      lastError = summariseIssues(parsed.error);
      this.onWarn(`openai: schema rejected the plan (attempt ${attempt}/${this.maxAttempts})`);
      userMessage =
        `${request.user}\n\nYour previous answer was rejected by the schema validator:\n` +
        `${lastError}\n\nReturn corrected JSON only.`;
    }

    throw new Error(
      `OpenAI did not return a valid plan after ${this.maxAttempts} attempts. Last error: ${lastError}`,
    );
  }

  private async chat(system: string, user: string, temperature: number): Promise<ChatResult> {
    const response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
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

    if (response.status === 401 || response.status === 403) {
      throw new Error(`OpenAI rejected the API key (${response.status}). Check OPENAI_API_KEY.`);
    }

    if (!response.ok) {
      throw new Error(`OpenAI request failed (${response.status}): ${await response.text()}`);
    }

    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
    };

    const choice = body.choices?.[0];
    if (!choice?.message?.content) throw new Error('OpenAI returned an empty completion');

    return { content: choice.message.content, finishReason: choice.finish_reason ?? null };
  }
}

type ParseResult = { ok: true; value: unknown } | { ok: false; error: string };

function tryParseJson(raw: string): ParseResult {
  const trimmed = raw
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();

  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/**
 * A rejected plan can produce hundreds of zod issues. Feeding all of them back
 * costs more tokens than the plan itself and buries the fixable ones.
 */
function summariseIssues(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string {
  const shown = error.issues
    .slice(0, MAX_VALIDATION_ISSUES)
    .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);

  const hidden = error.issues.length - shown.length;
  return hidden > 0 ? `${shown.join('\n')}\n...and ${hidden} more` : shown.join('\n');
}
