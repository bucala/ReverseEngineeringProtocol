import { FileFormatError } from './crypto'

/** Translation key describing why a file could not be opened. */
export function fileErrorKey(err: unknown): string {
  return err instanceof FileFormatError ? `fileError.${err.code}` : 'fileError.unknown'
}
