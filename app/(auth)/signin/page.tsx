'use client'
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { Suspense, useActionState } from "react"
import { signin } from '@/app/actions/auth'
import { clearLists } from '@/hooks/use-list'

export default function Signin() {

  const [data, action, isPending] = useActionState(signin, null)
  return (
    <>
    <Suspense fallback={<div>...loading</div>}>
    <div className="flex justify-center items-center h-screen">
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Login to your account</CardTitle>
        <CardDescription>
          Enter your email below to login to your account
        </CardDescription>
        <CardAction>
          <Link href={'/signup'}>
            <Button variant="link">
              Sign Up
            </Button>
            </Link>
        </CardAction>
        {data?.message && <p className="text-sm text-red-500">{data.message}</p>}
      </CardHeader>
      <CardContent>
        <form id="signin-form" action={action} onSubmit={clearLists}>
          <div className="flex flex-col gap-6">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="m@example.com"
                required
              />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center">
                <Label htmlFor="password">Password</Label>
                <a
                  href="#"
                  className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                >
                  Forgot your password?
                </a>
              </div>
              <Input 
                id="password" 
                name="password" 
                type="password" 
                required />
            </div>
          </div>
        </form>
      </CardContent>
      <CardFooter className="flex-col gap-2">
        {!isPending ? 
        <Button form="signin-form" type="submit" className="w-full">
          Login
        </Button> 
        :
        <Button disabled form="signin-form" type="submit" className="w-full">
          Submit...
        </Button>
        }
      </CardFooter>
    </Card>
    </div>
    </Suspense>
    </>
  )
}


