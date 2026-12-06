import postgres from 'postgres';
import type { Sql, Options } from 'postgres';
import { env } from '$env/dynamic/private';

// Postgres.js - PostgreSQL client for Node.js
// https://github.com/porsager/postgres

export type PostgresSql = Sql<Record<string, postgres.PostgresType>>;

// was using a type helper here, but worsens usage because of the complexity
export interface PostgresOptions extends Options<Record<string, postgres.PostgresType>> {
	host: string;
	port: number;
	database: string;
	username: string;
	password: string;
}

const toDefaultPostgresOptions = (): PostgresOptions => ({
	host: env.PGHOST,
	port: Number(env.PGPORT),
	database: env.PGDATABASE,
	username: env.PGUSER,
	password: env.PGPASSWORD,
	idle_timeout: Number(env.PGIDLE_TIMEOUT) || undefined,
	connect_timeout: Number(env.PGCONNECT_TIMEOUT) || undefined,
	// postgres.js does not convert PGMAX to a number; never pass undefined here
	max: Number(env.PGMAX) || 10,
	connection: { application_name: env.PGAPPNAME || 'loom-hub' }
});

export const defaultPostgresOptions = toDefaultPostgresOptions();

const globalForSql = globalThis as typeof globalThis & { loomSql?: PostgresSql };

// One pool per process. Do not call end() on it per request or per job.
export const getSql = (): PostgresSql =>
	(globalForSql.loomSql ??= postgres(defaultPostgresOptions));
