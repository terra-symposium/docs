export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
export const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
export const isFunction = (value: unknown): value is (...args: never[]) => unknown =>
  typeof value === 'function';
export const isNumber = (value: unknown): value is number => typeof value === 'number';
export const isString = (value: unknown): value is string => typeof value === 'string';
export const trimmed = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
type ValueType = {
  bigint: bigint;
  boolean: boolean;
  function: (...args: never[]) => unknown;
  number: number;
  object: object | null;
  string: string;
  symbol: symbol;
  undefined: undefined;
};
export function validateType<T extends readonly (keyof ValueType)[]>(
  types: T,
  value: unknown,
): value is ValueType[T[number]] {
  return types.some((type) => typeof value === type);
}
