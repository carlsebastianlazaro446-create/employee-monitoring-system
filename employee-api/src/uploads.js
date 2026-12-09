import { mkdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import path from 'node:path';

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

export function removeFiles(storedNames) {
  return Promise.all(storedNames.map((n) => unlink(path.join(UPLOAD_DIR, n)).catch(() => {})));
}
