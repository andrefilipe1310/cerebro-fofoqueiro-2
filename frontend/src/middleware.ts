// @path frontend/src/middleware.ts
// @owner frontend
// @responsibility Manda para o login quem ainda não entrou
import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = ['/login', '/2fa', '/workspace'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const token = request.cookies.get('access_token')?.value;

  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icon.svg|api/).*)'],
};
