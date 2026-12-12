/**
 * Anthropic Claude model selectors
 * - DEFAULT: Haiku (cheap, for student-facing queries)
 * - PREMIUM: Opus (expensive, for admin content generation)
 */

export function getDefaultModel(): string {
  return process.env.ANTHROPIC_DEFAULT_MODEL || 'claude-haiku-5-5';
}

export function getPremiumModel(): string {
  return process.env.ANTHROPIC_PREMIUM_MODEL || 'claude-opus-5';
}

export function getSonnetModel(): string {
  return 'claude-sonnet-4-6';
}
