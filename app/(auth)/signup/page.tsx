'use client'

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from "react-hook-form";
import { Card, CardDescription, CardHeader, CardTitle, CardAction, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import Link from 'next/link'
import { signup } from "../../actions/auth";
import { clearLists } from "@/hooks/use-list";
import { Suspense, useActionState } from "react";
export default function Signup(){
    const onChangeHandle = (e:React.ChangeEvent<HTMLInputElement>) => {
        const password = e.target.value
        // Todo add onchange password strength for client side

        
    }
    const [data, action, isPending] = useActionState(signup, null)
    return(
        <>
            <Suspense fallback={<div>Loading...</div>}>
            <div className="flex justify-center items-center h-screen">
                <Card className="w-full max-w-sm">
                    <CardHeader>
                        <CardTitle>Sign up a new account</CardTitle>
                        <CardDescription>Enter your details to signup your account</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form id="signup-form" action={action} onSubmit={clearLists}>
                            <div className="flex flex-col gap-6">
                                <div className="grid gap-2">
                                    <Label>Email</Label>
                                    <Input 
                                      id='email'
                                      name='email'
                                      type='email'
                                      defaultValue={data?.inputs?.email}
                                      placeholder='example@email.com'
                                      required
                                      className={data?.errors.email ? 'border-red-400' : ''}
                                    />
                                    {data?.errors.email && (
                                        <p className="text-red-500 text-sm">
                                            {data.errors.email}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label>Full Name</Label>
                                    <Input 
                                      id='name'
                                      name='name'
                                      type='text'
                                      defaultValue={data?.inputs?.name}
                                      placeholder='John Doe'
                                      required
                                    />
                                    {data?.errors.name && (
                                        <p className="text-red-500 text-sm">
                                            {data?.errors.name}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label>Password</Label>
                                    <Input
                                      id="password"
                                      name="password"
                                      type="password"
                                      placeholder="Shh..."
                                      required
                                      onChange={onChangeHandle}/>
                                </div>

                                <div className="grid gap-2">
                                    <Label>Confirm Password</Label>
                                    <Input
                                      id="confirmPassword"
                                      name="confirmPassword"
                                      type="password"
                                      placeholder="Confirm Password"
                                      required
                                      onChange={onChangeHandle}/>
                                      {data?.errors.confirmPassword && (
                                        <p className="text-red-500 text-sm">{data?.errors.confirmPassword}</p>
                                      )}
                                </div>

                                <div>
                                    <span>Already have an account? <span className="ml-auto inline-block text-sm underline-offset-4 hover:underline"><Link href={'/signin'}>Signin.</Link></span></span>
                                </div>
                            </div>
                            
                        </form>
                    </CardContent>
                    <CardFooter>
                        <CardAction>
                            {!isPending ? <Button type="submit" form="signup-form">Sign up</Button> : <Button type="submit" disabled form="signup-form">Submitting...</Button> }
                        </CardAction>
                    </CardFooter>
                </Card>
            </div>
            </Suspense>
        </>
    )
}