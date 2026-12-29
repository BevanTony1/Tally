// Creates a super admin account, or makes an existing account one: npm run create-super-admin
import 'dotenv/config'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import bcrypt from 'bcrypt'
import { drizzle } from 'drizzle-orm/node-postgres'
import { and, eq } from 'drizzle-orm'
import { Pool } from 'pg'
import { emailSchema, newUserSchema } from '../app/lib/new-user'
import { roleKeys } from '../app/lib/roles'
import { roleTable, userTable } from '../db/schema'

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

    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    const db = drizzle({ client: pool })
    try {
        const parsedEmail = emailSchema.safeParse(await terminal.question('Email: '))
        if(!parsedEmail.success) throw new Error(parsedEmail.error.issues.map((issue) => issue.message).join('\n'))
        const email = parsedEmail.data

        const [superAdmin] = await db.select({ id: roleTable.id }).from(roleTable).where(eq(roleTable.key, roleKeys.superAdmin)).limit(1)
        if(!superAdmin) throw new Error('There is no administrator role. Run npx drizzle-kit migrate first.')

        const [existing] = await db.select({ id: userTable.id, name: userTable.name, roleId: userTable.roleId, role: roleTable.name, password: userTable.password, createdAt: userTable.createdAt }).from(userTable).leftJoin(roleTable, eq(userTable.roleId, roleTable.id)).where(eq(userTable.email, email)).limit(1)
        if(existing){
            if(existing.roleId === superAdmin.id){
                console.log(`${email} is already an administrator.`)
                return
            }
            // Signup doesn't check who owns an email, so the account may belong to someone else
            console.log(`${email} already has an account: ${existing.name}, ${existing.role ?? 'no role'}, created ${existing.createdAt.toLocaleString()}.`)
            console.log('Anyone can sign up with any email. Whoever knows the password of this account becomes an administrator, so only continue if you know it is theirs.')
            const answer = await terminal.question('Make it an administrator? (y/N) ')
            if(!/^y(es)?$/i.test(answer.trim())){
                console.log('Nothing was changed.')
                return
            }
            // Only if it is still the account that was just confirmed, its email or password may have changed meanwhile
            const updated = await db.update(userTable).set({ roleId: superAdmin.id })
                .where(and(eq(userTable.id, existing.id), eq(userTable.email, email), eq(userTable.password, existing.password))).returning({ id: userTable.id })
            if(updated.length === 0) throw new Error('This account was changed or deleted meanwhile. Nothing was changed, run this again.')
            console.log(`${email} is now an administrator. The password stays the same.`)
            return
        }

        const name = await terminal.question('Name: ')
        const password = await askHidden('Password: ')
        const confirmPassword = await askHidden('Confirm password: ')

        const parsedData = newUserSchema.safeParse({ name, email, password })
        if(!parsedData.success) throw new Error(parsedData.error.issues.map((issue) => issue.message).join('\n'))
        if(password !== confirmPassword) throw new Error('Passwords do not match')

        const created = await db.insert(userTable)
            .values({ ...parsedData.data, password: await bcrypt.hash(password, 10), roleId: superAdmin.id })
            .onConflictDoNothing({ target: userTable.email }).returning({ id: userTable.id })
        if(created.length === 0) throw new Error('Email is already in use')
        console.log(`Administrator ${email} created. Sign in at /signin.`)
    } finally {
        terminal.close()
        await pool.end()
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
})
