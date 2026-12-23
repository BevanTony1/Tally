import 'server-only'
import { cookies } from "next/headers"
import { cache } from 'react'
import { decrypt } from "./session"
import { redirect } from 'next/navigation'
import { documentTable, fieldTable, pagetable, titleTable, userTable } from '@/db/schema'
import { db } from '@/db/index'
import { and, asc, desc, eq } from 'drizzle-orm'

export const verifySession = cache(async() => {
    const cookieStore = ((await cookies()).get('session')?.value)
    const session = await decrypt(cookieStore)

    if(!session?.user) redirect('/signin')

    
    
    return { isAuth: true, userId: session.user as number }
})

export const getUserData = cache(async() => {
    const { userId } = await verifySession()
    const [user] = await db.select({name: userTable.name, email:userTable.email}).from(userTable).where(eq(userTable.id, userId))
    return user ?? null
})

export const getTitles = cache(async() => {
    await verifySession()
    return db.select({ id: titleTable.id, name: titleTable.name }).from(titleTable).orderBy(asc(titleTable.name))
})

// Every page with the name of its title, in the order they were created
export const getPages = cache(async() => {
    await verifySession()
    return db
        .select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, type: pagetable.type, titleId: titleTable.id, title: titleTable.name })
        .from(pagetable)
        .innerJoin(titleTable, eq(pagetable.titleId, titleTable.id))
        .orderBy(asc(pagetable.id))
})

// Every title with its pages, in sidebar order
export const getPagesByTitle = cache(async() => {
    await verifySession()
    const [titles, pages] = await Promise.all([
        db.select({ id: titleTable.id, title: titleTable.name }).from(titleTable).orderBy(asc(titleTable.position), asc(titleTable.id)),
        db.select({ id: pagetable.id, name: pagetable.name, route: pagetable.route, icon: pagetable.icon, titleId: pagetable.titleId }).from(pagetable).orderBy(asc(pagetable.position), asc(pagetable.id))
    ])
    return titles.map((title) => ({ ...title, pages: pages.filter((page) => page.titleId === title.id) }))
})

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0]

// The query behind getFields, for actions that need it inside a transaction
export function selectFields(tx: Transaction | typeof db, pageId: number){
    return tx
        .select({ id: fieldTable.id, label: fieldTable.label, type: fieldTable.type, required: fieldTable.required, options: fieldTable.options })
        .from(fieldTable)
        .where(eq(fieldTable.pageId, pageId))
        .orderBy(asc(fieldTable.position), asc(fieldTable.id))
}

export const getFields = cache(async(pageId: number) => {
    await verifySession()
    return selectFields(db, pageId)
})

// The ids of the pages that have fields, so entries can be added to them
export const getPageIdsWithFields = cache(async() => {
    await verifySession()
    const rows = await db.selectDistinct({ pageId: fieldTable.pageId }).from(fieldTable)
    return rows.map((row) => row.pageId)
})

// Newest first
export const getDocuments = cache(async(pageId: number, limit: number, offset = 0) => {
    await verifySession()
    return db.select({ id: documentTable.id, data: documentTable.data }).from(documentTable)
        .where(eq(documentTable.pageId, pageId)).orderBy(desc(documentTable.id)).limit(limit).offset(offset)
})

export const getDocument = cache(async(pageId: number, documentId: number) => {
    await verifySession()
    const [document] = await db.select({ id: documentTable.id, data: documentTable.data, updatedAt: documentTable.updatedAt }).from(documentTable)
        .where(and(eq(documentTable.pageId, pageId), eq(documentTable.id, documentId))).limit(1)
    return document
})

// The one document of a single page, if it was saved before
export const getSingleDocument = cache(async(pageId: number) => {
    await verifySession()
    const [document] = await db.select({ id: documentTable.id, data: documentTable.data, updatedAt: documentTable.updatedAt }).from(documentTable)
        .where(eq(documentTable.pageId, pageId)).orderBy(asc(documentTable.id)).limit(1)
    return document
})
