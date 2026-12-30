import { notFound, redirect } from 'next/navigation'
import DeleteDialog from './DeleteDialog'
import DocumentDetails from './DocumentDetails'
import DocumentForm from './DocumentForm'
import { EntryListPlaceholder } from './EntryScreen'
import { deleteDocument, saveDocument } from '@/app/actions/documents'
import { companyDefaults, getLockedFields } from '@/app/lib/company'
import { companyRoute } from '@/app/lib/company-options'
import { getDocument, getDocuments, getFields, getPageAccess, getPages, getSingleDocument } from '@/app/lib/dal'
import { isListPage, parseEntryRoute } from '@/app/lib/page-routes'

// Builds the screen for a page from its type and fields:
//   /todo      the form itself on single pages, or a placeholder until EntryScreen has the list
//   /todo/new  a new document
//   /todo/5    an existing document
// What can be done with documents depends on the role.
export default async function PageView({ path }: { path: string }){
    const pages = await getPages()
    const exactPage = pages.find((page) => page.route === path)
    const entryRoute = exactPage ? null : parseEntryRoute(path)
    const page = exactPage ?? pages.find((page) => page.route === entryRoute?.listRoute && isListPage(page))
    if(!page) notFound()
    const access = await getPageAccess(page.route)
    if(!access) redirect('/dashboard')

    const documentId = entryRoute && entryRoute.entry !== 'new' ? Number(entryRoute.entry) : null
    const document = documentId === null ? undefined : await getDocument(page.id, documentId)
    if(documentId !== null && !document) notFound()

    const fields = await getFields(page.id)
    if(fields.length === 0){
        return <p>{page.name} has nothing to show yet.</p>
    }

    if(document){
        if(!access.canEdit){
            return(
                <DocumentDetails title={`${page.name} #${document.id}`} fields={fields} data={document.data}>
                    {access.canDelete && <DeleteDialog title='Delete this entry?' description={`${page.name} #${document.id} will be deleted. This can't be undone.`} onDelete={deleteDocument.bind(null, page.id, document.id)}/>}
                </DocumentDetails>
            )
        }
        // The key starts a fresh form once the entry was saved
        return <DocumentForm key={`${document.id}-${document.updatedAt.getTime()}`} action={saveDocument.bind(null, page.id, document.id)} page={page} fields={fields} document={document} canDelete={access.canDelete}/>
    }
    if(entryRoute){
        if(!access.canCreate) redirect(page.route)
        // The key starts a fresh form once an entry was created
        const [latest] = await getDocuments(page.id, 1)
        return <DocumentForm key={`new-${latest?.id}`} action={saveDocument.bind(null, page.id, null)} page={page} fields={fields}/>
    }
    if(page.type === 'single'){
        const saved = await getSingleDocument(page.id)
        if(saved && !access.canEdit) return <DocumentDetails title={page.name} fields={fields} data={saved.data}/>
        if(!saved && !access.canCreate) return <p>{page.name} was not filled in yet.</p>
        const isCompany = page.route === companyRoute
        return <DocumentForm action={saveDocument.bind(null, page.id, saved?.id ?? null)} page={page} fields={fields} document={saved} defaults={isCompany ? companyDefaults(fields) : undefined} locked={isCompany ? await getLockedFields(fields) : undefined}/>
    }

    return <EntryListPlaceholder/>
}
