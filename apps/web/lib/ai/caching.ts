/**
 * Anthropic Prompt Caching helpers
 * Reduces cost by 90% for repeated prompts
 *
 * Usage:
 * ```
 * const message = await client.messages.create({
 *   model: getPremiumModel(),
 *   system: [
 *     { type: 'text', text: 'Normal system prompt' },
 *     {
 *       type: 'text',
 *       text: 'Repeated context (long)...',
 *       cache_control: { type: 'ephemeral' }
 *     }
 *   ],
 *   messages: [...]
 * })
 * ```
 */

export function cachedSystemPrompt(prompt: string) {
  return {
    type: 'text' as const,
    text: prompt,
    cache_control: { type: 'ephemeral' as const },
  };
}

export function cachedUserContent(content: string) {
  return {
    type: 'text' as const,
    text: content,
    cache_control: { type: 'ephemeral' as const },
  };
}

/**
 * Split system prompt into cacheable + dynamic parts
 * Example:
 * [
 *   normalSystemPrompt("당신은 영어 선생님입니다."),
 *   cachedSystemPrompt("TOEFL 출제 가이드 (고정)..."),
 * ]
 */
export function normalSystemPrompt(prompt: string) {
  return {
    type: 'text' as const,
    text: prompt,
  };
}
