import { notFound } from 'next/navigation'
import DocumentDetails from './DocumentDetails'
import DocumentForm from './DocumentForm'
import DocumentList from './DocumentList'
import { saveDocument } from '@/app/actions/documents'
import { getDocument, getDocuments, getFields, getPages, getSingleDocument, getUserData } from '@/app/lib/dal'
import { isListPage, parseEntryRoute } from '@/app/lib/page-routes'
import { canEditEntries } from '@/app/lib/roles'

const listLimit = 100

type PageViewProps = {
    path: string
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

// Builds the screen for a page from its type and fields:
//   /todo         the list, or the form itself on single pages
//   /todo?page=2  older entries of the list
//   /todo/new     a new document
//   /todo/5       an existing document
// Saved documents are read-only for members.
export default async function PageView({ path, searchParams }: PageViewProps){
    const pages = await getPages()
    const exactPage = pages.find((page) => page.route === path)
    const entryRoute = exactPage ? null : parseEntryRoute(path)
    const page = exactPage ?? pages.find((page) => page.route === entryRoute?.listRoute && isListPage(page))
    if(!page) notFound()

    const documentId = entryRoute && entryRoute.entry !== 'new' ? Number(entryRoute.entry) : null
    const document = documentId === null ? undefined : await getDocument(page.id, documentId)
    if(documentId !== null && !document) notFound()

    const fields = await getFields(page.id)
    if(fields.length === 0){
        return <p>{page.name} has nothing to show yet.</p>
    }

    const canEdit = canEditEntries((await getUserData())?.role)
    if(document){
        if(!canEdit) return <DocumentDetails title={`${page.name} #${document.id}`} fields={fields} data={document.data}/>
        // The key starts a fresh form once the entry was saved
        return <DocumentForm key={`${document.id}-${document.updatedAt.getTime()}`} action={saveDocument.bind(null, page.id, document.id)} page={page} fields={fields} document={document}/>
    }
    if(entryRoute){
        // The key starts a fresh form once an entry was created
        const [latest] = await getDocuments(page.id, 1)
        return <DocumentForm key={`new-${latest?.id}`} action={saveDocument.bind(null, page.id, null)} page={page} fields={fields}/>
    }
    if(page.type === 'single'){
        const saved = await getSingleDocument(page.id)
        if(saved && !canEdit) return <DocumentDetails title={page.name} fields={fields} data={saved.data}/>
        return <DocumentForm action={saveDocument.bind(null, page.id, saved?.id ?? null)} page={page} fields={fields} document={saved}/>
    }

    const { page: pageParam } = await searchParams
    const pageNumber = typeof pageParam === 'string' && /^[1-9]\d{0,5}$/.test(pageParam) ? Number(pageParam) : 1
    // One more than fits tells whether there are older ones
    const documents = await getDocuments(page.id, listLimit + 1, (pageNumber - 1) * listLimit)
    return <DocumentList page={page} fields={fields} documents={documents.slice(0, listLimit)} pageNumber={pageNumber} hasOlder={documents.length > listLimit}/>
}
