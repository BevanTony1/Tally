// The todos in the app's database, for the next-todo skill.
// Usage (in the project root or a worktree):
//   node .claude/skills/next-todo/scripts/todos.mjs             lists the open todos, one JSON object per line. Only reads.
//   node .claude/skills/next-todo/scripts/todos.mjs done <id>   marks one todo as done. Only in a local database.
// Exits with 2 when it failed.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { config } from 'dotenv'
import pg from 'pg'

const [command = 'list', idText] = process.argv.slice(2)
let client
try {
    if(!['list', 'done'].includes(command)) throw new Error('Use no arguments, or: done <id>')
    if(command === 'done' && !/^[1-9]\d*$/.test(idText ?? '')) throw new Error('done needs the id of a todo')

    // A worktree usually has no .env, so then the one of the main folder is used
    const gitFolder = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim()
    config({ path: ['.env', path.join(path.dirname(gitFolder), '.env')], quiet: true })
    if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set')

    client = new pg.Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 })
    if(command === 'done' && !['localhost', '127.0.0.1', '::1'].includes(client.host)) throw new Error('The database is not local. Tick the todo in the app instead')
    await client.connect()

    if(command === 'done'){
        const { rows: [todo] } = await client.query(`update todos set status = 'done', done = true, updated_at = now() where id = $1 and status not in ('done', 'cancelled') returning id, subject`, [idText])
        if(!todo) throw new Error(`There is no open todo with id ${idText}`)
        console.log(`Done: ${todo.id} ${todo.subject}`)
    } else {
        // Newest first, like the Todo page does by default
        const { rows } = await client.query(`
            select todos.id, users.id as "ownerId", users.name as owner, subject, status, priority, due_date::text as due, description
            from todos join users on users.id = todos.user_id
            where status not in ('done', 'cancelled') order by todos.created_at desc, todos.id desc`)
        for(const todo of rows) console.log(JSON.stringify(todo))
        if(rows.length === 0) console.log('No open todos')
    }
} catch(error) {
    console.error(`Failed: ${error.message || error.code}`)
    process.exitCode = 2
} finally {
    await client?.end().catch(() => {})
}
