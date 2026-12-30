import Form from 'next/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import FormCard from './FormCard'
import FormHeader from './FormHeader'

type ReturnSaleFormProps = {
    // What was typed before, and why that didn't work
    number?: string
    message?: string
}

// The first step of a return. By number instead of a list, so any sale can be found, however old.
export default function ReturnSaleForm({ number, message }: ReturnSaleFormProps){
    return(
        <Form action='/return/new'>
            <FormCard>
                <FormHeader title='New return' description='For something a customer brings back. Start with the sale it is from.'>
                    <Button type='submit'>Next</Button>
                </FormHeader>
                <div className='grid max-w-sm gap-2'>
                    <Label htmlFor='return-sale'>Sale number</Label>
                    <Input id='return-sale' name='sale' type='text' inputMode='numeric' autoComplete='off' placeholder='Like 12' defaultValue={number} maxLength={10} required/>
                    {message && <p role='alert' className='text-red-500 text-sm'>{message}</p>}
                </div>
            </FormCard>
        </Form>
    )
}
