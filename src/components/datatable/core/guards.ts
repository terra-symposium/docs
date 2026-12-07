/**
 * src/components/datatable/core/guards.ts
 * Runtime type guards used to validate untrusted DataTable values.
 */

/*//////////////////////////////////////////////////
TYPES
//////////////////////////////////////////////////*/

/**
 * Runtime value types recognized by {@link validateType}.
 */
type ValType = {
  bigint: bigint;
  boolean: boolean;
  function: (...args: never[]) => unknown;
  number: number;
  object: object | null;
  string: string;
  symbol: symbol;
  undefined: undefined;
};

/**
 * Narrows a non-null, non-array object to a string-keyed record.
 *
 * @param val - Candidate object value.
 *
 * @returns Whether it is a non-null object and not an array.
 */
// @terra-test-source datatable.guard.is-record
export const isRecord = (val: unknown): val is Record<string, unknown> => typeof val === 'object' && val !== null && !Array.isArray(val);

/**
 * Narrows a value to a boolean primitive.
 *
 * @param val - Candidate value to inspect.
 *
 * @returns Whether the value is a boolean.
 */
// @terra-test-source datatable.guard.is-boolean
export const isBoolean = (val: unknown): val is boolean => typeof val === 'boolean';

/**
 * Narrows a value to a callable function.
 *
 * @param val - Candidate value to inspect.
 *
 * @returns Whether the value is callable.
 */
// @terra-test-source datatable.guard.is-function
export const isFn = (val: unknown): val is (...args: never[]) => unknown => typeof val === 'function';

/**
 * Narrows a value to a number primitive.
 *
 * @param val - Candidate value to inspect.
 *
 * @returns Whether the value is a number.
 */
// @terra-test-source datatable.guard.is-number
export const isNumber = (val: unknown): val is number => typeof val === 'number';

/**
 * Narrows a value to a string primitive.
 *
 * @param val - Candidate value to inspect.
 *
 * @returns Whether the value is a string.
 */
// @terra-test-source datatable.guard.is-string
export const isString = (val: unknown): val is string => typeof val === 'string';

/**
 * Trims string input and returns an empty string for other values.
 *
 * @param val - Candidate string value.
 *
 * @returns Trimmed text, or an empty string when the input is not a string.
 */
// @terra-test-source datatable.guard.trimmed
export const trimmed = (val: unknown): string => (typeof val === 'string' ? val.trim() : '');

/**
 * Narrows an unknown value when its runtime type matches any listed type.
 *
 * @param types - Runtime `typeof` labels accepted by the caller.
 * @param val - Candidate value checked against the accepted labels.
 *
 * @returns Whether the value matches at least one listed runtime type.
 */
// @terra-test-source datatable.guard.valid-type
export function validType<T extends readonly (keyof ValType)[]>(types: T, val: unknown): val is ValType[T[number]] {
  return types.some(
    // @terra-test-source datatable.guard.valid-type.predicate
    (t) => typeof val === t,
  );
}
