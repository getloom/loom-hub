import { Repo } from '$lib/db/repo';
import type { Setting } from '$lib/system/settings/settingsService';

//TODO replace with a proper logger system
const log = console;

const COLUMNS: ('key' | 'value')[] = ['key', 'value'];

export class SettingsRepo extends Repo {
	async findAll(): Promise<Setting[]> {
		log.debug('[findAll] all settings');
		const data = await this.sql<Setting[]>`
			SELECT key, value, created_at, updated_at
			FROM settings
		`;
		log.debug('[findAll] result', data);
		return data;
	}

	async findByKey(key: string): Promise<Setting | undefined> {
		log.debug(`[findByKey] setting ${key}`);
		const data = await this.sql<Setting[]>`
			SELECT key, value, created_at, updated_at
			FROM settings
			WHERE key = ${key}
		`;
		log.debug('[findByKey] result', data);
		return data[0];
	}

	async findByPrefix(prefix: string): Promise<Setting[]> {
		log.debug(`[findByPrefix] settings ${prefix}`);
		// prefix is a trusted constant with no LIKE wildcards
		const data = await this.sql<Setting[]>`
			SELECT key, value, created_at, updated_at
			FROM settings
			WHERE key LIKE ${prefix + '%'}
		`;
		log.debug('[findByPrefix] result', data);
		return data;
	}

	/** One statement, so all rows commit together and share the same now(). */
	async upsertMany(entries: Record<string, string>): Promise<Setting[]> {
		log.debug('[upsertMany] settings', Object.keys(entries));
		const rows = Object.entries(entries).map(([key, value]) => ({ key, value }));
		if (rows.length === 0) return [];
		const data = await this.sql<Setting[]>`
			INSERT INTO settings ${this.sql(rows, ...COLUMNS)}
			ON CONFLICT (key) DO UPDATE
			SET value = EXCLUDED.value, updated_at = now()
			RETURNING key, value, created_at, updated_at
		`;
		log.debug('[upsertMany] result', data);
		return data;
	}

	async upsert(key: string, value: string): Promise<Setting> {
		log.debug(`[upsert] setting ${key}`);
		const data = await this.sql<Setting[]>`
			INSERT INTO settings (key, value)
			VALUES (${key}, ${value})
			ON CONFLICT (key) DO UPDATE
			SET value = EXCLUDED.value, updated_at = now()
			RETURNING key, value, created_at, updated_at
		`;
		log.debug('[upsert] result', data);
		return data[0];
	}

	async insertIfMissing(key: string, value: string): Promise<Setting | undefined> {
		log.debug(`[insertIfMissing] setting ${key}`);
		const data = await this.sql<Setting[]>`
			INSERT INTO settings (key, value)
			VALUES (${key}, ${value})
			ON CONFLICT (key) DO NOTHING
			RETURNING key, value, created_at, updated_at
		`;
		log.debug('[insertIfMissing] result', data);
		return data[0];
	}

	async delete(key: string): Promise<Setting | undefined> {
		log.debug(`[delete] setting ${key}`);
		const data = await this.sql<Setting[]>`
			DELETE FROM settings
			WHERE key = ${key}
			RETURNING key, value, created_at, updated_at
		`;
		log.debug('[delete] result', data);
		return data[0];
	}
}
