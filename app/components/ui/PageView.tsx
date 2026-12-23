import Link from 'next/link'
import { notFound } from 'next/navigation'
import DocumentForm from './DocumentForm'
import DocumentList from './DocumentList'
import { getDocument, getDocuments, getFields, getPages, getSingleDocument } from '@/app/lib/dal'

const listLimit = 100

// Builds the screen for a page from its type and fields:
//   /todo      the list, or the form itself on single pages
//   /todo/new  a new document
//   /todo/5    an existing document
export default async function PageView({ path }: { path: string }){
    const pages = await getPages()
    const exactPage = pages.find((page) => page.route === path)

    const lastSlash = path.lastIndexOf('/')
    const documentKey = path.slice(lastSlash + 1)
    const page = exactPage ?? pages.find((page) => page.type === 'multiple' && page.route === path.slice(0, lastSlash))
    if(!page) notFound()

    const fields = await getFields(page.id)
    if(fields.length === 0){
        return <p>{page.name} has no fields yet. <Link href={`/page/${page.id}`} className='underline'>Add fields</Link> to start using it.</p>
    }

    if(exactPage?.type === 'single'){
        return <DocumentForm page={page} fields={fields} document={await getSingleDocument(page.id)}/>
    }
    if(exactPage){
        const documents = await getDocuments(page.id, listLimit + 1)
        return <DocumentList page={page} fields={fields} documents={documents.slice(0, listLimit)} limit={documents.length > listLimit ? listLimit : undefined}/>
    }
    if(documentKey === 'new'){
        return <DocumentForm page={page} fields={fields}/>
    }

    const document = /^[1-9]\d{0,8}$/.test(documentKey) ? await getDocument(page.id, Number(documentKey)) : undefined
    if(!document) notFound()
    return <DocumentForm page={page} fields={fields} document={document}/>
}
