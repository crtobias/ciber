export class RuleError extends Error {}

export function ensure(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleError(message)
}
