// Creates a super admin account: npm run create-super-admin
import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import bcrypt from 'bcrypt'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { newUserSchema } from '../app/lib/new-user'
import { userTable } from '../db/schema'

async function main(){
    if(!process.stdin.isTTY) throw new Error('Run this in a terminal, it asks for a password')

    // Hides what is typed while asking for the password
    let hidden = false
    const output = new Writable({
        write(chunk, encoding, callback){
            if(!hidden) process.stdout.write(chunk)
            callback()
        }
    })
    const terminal = createInterface({ input: process.stdin, output, terminal: true })
    // Without this, Ctrl+C would end the script as if it had worked
    terminal.on('SIGINT', () => {
        process.stdout.write('\n')
        process.exit(130)
    })
    const askHidden = async (question: string) => {
        process.stdout.write(question)
        hidden = true
        const answer = await terminal.question('')
        hidden = false
        process.stdout.write('\n')
        return answer
    }

    const name = await terminal.question('Name: ')
    const email = await terminal.question('Email: ')
    const password = await askHidden('Password: ')
    const confirmPassword = await askHidden('Confirm password: ')
    terminal.close()

    const parsedData = newUserSchema.safeParse({ name, email, password })
    if(!parsedData.success) throw new Error(parsedData.error.issues.map((issue) => issue.message).join('\n'))
    if(password !== confirmPassword) throw new Error('Passwords do not match')

    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    try {
        const created = await drizzle({ client: pool }).insert(userTable)
            .values({ ...parsedData.data, password: await bcrypt.hash(password, 10), role: 'super_admin' })
            .onConflictDoNothing({ target: userTable.email }).returning({ id: userTable.id })
        if(created.length === 0) throw new Error('Email is already in use')
        console.log(`Super admin ${parsedData.data.email} created. Sign in at /signin.`)
    } finally {
        await pool.end()
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
})
