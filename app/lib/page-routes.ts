// Pages with a screen written in code, so fields don't apply to them
const builtInRoutes = ['/dashboard', '/page', '/title', '/signin', '/signup']

export const isBuiltInRoute = (route: string) => builtInRoutes.some((builtIn) => route === builtIn || route.startsWith(`${builtIn}/`))
