// Lists the migrations in drizzle/ that the database in .env doesn't have yet, and says whether that database is local. Only reads.
// Usage: node .claude/skills/database-migrations/scripts/pending.mjs   (run in the project root)
// Exits with 0 when up to date, 1 when migrations are pending, 2 when it couldn't check.
import 'dotenv/config'
import { existsSync, readdirSync } from 'node:fs'
import pg from 'pg'

let client
try {
    if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')
    // In here, because it throws on an address that isn't valid
    client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 })
    // The host pg connects to. The one in the URL can be another, because ?host= replaces it.
    console.log(`Database: ${['localhost', '127.0.0.1'].includes(client.host) ? 'local' : 'not local'}`)
    const migrations = readdirSync('drizzle').filter((name) => existsSync(`drizzle/${name}/migration.sql`)).sort()
    await client.connect()
    // A new database has no migrations table until the first migrate
    const { rows: [{ found }] } = await client.query(`select to_regclass('drizzle.__drizzle_migrations') is not null as found`)
    const applied = found ? (await client.query('select name from drizzle.__drizzle_migrations')).rows.map((row) => row.name) : []

    const pending = migrations.filter((name) => !applied.includes(name))
    console.log(pending.length === 0 ? 'Up to date' : `Pending:\n${pending.join('\n')}`)
    // Usually from another branch
    const unknown = applied.filter((name) => !migrations.includes(name))
    if(unknown.length > 0) console.log(`Applied, but not in drizzle/:\n${unknown.join('\n')}`)
    process.exitCode = pending.length === 0 ? 0 : 1
} catch(error) {
    console.error(`Could not check: ${error.message || error.code}`)
    process.exitCode = 2
} finally {
    await client?.end().catch(() => {})
}
