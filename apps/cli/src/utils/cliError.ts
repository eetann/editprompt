import { isArgsValidationError, isCommandNotFoundError } from "gunshi";

/**
 * The exit code for an argument error thrown by gunshi, which has already
 * printed its message: 1 for an unknown command or invalid argument value.
 * Returns undefined for any other error.
 */
export function getArgumentErrorExitCode(error: unknown): 1 | undefined {
  if (!(error instanceof AggregateError)) {
    return undefined;
  }
  const errors: unknown[] = error.errors;
  if (errors.some((each) => isCommandNotFoundError(each))) {
    return 1;
  }
  return errors.every((each) => isArgsValidationError(each)) ? 1 : undefined;
}
