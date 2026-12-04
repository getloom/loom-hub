import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

// Write to a temp file and rename, so readers never see a partial file.
// The directory itself is never removed or renamed: it may be a mount point.
export async function writeFileAtomic(dir: string, file: string, bytes: Buffer | string) {
	await fs.mkdir(dir, { recursive: true });
	await fs.chmod(dir, 0o755); // nginx and other readers; independent of umask
	const target = path.join(dir, file);
	const temp = path.join(dir, `.${file}.${randomUUID()}.tmp`);
	try {
		await fs.writeFile(temp, bytes);
		await fs.chmod(temp, 0o644);
		await fs.rename(temp, target);
	} finally {
		await fs.rm(temp, { force: true });
	}
	return fs.stat(target);
}
