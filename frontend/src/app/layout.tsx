// @path frontend/src/app/layout.tsx
// @owner frontend
// @responsibility Layout raiz: fontes, metadados e providers
import type { Metadata, Viewport } from 'next';
import { Barlow_Semi_Condensed, IBM_Plex_Mono, IBM_Plex_Sans } from 'next/font/google';
import { THEME_SCRIPT } from '@/lib/utils/themeScript';
import './globals.css';
import { Providers } from './providers';

const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-sans' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' });
const display = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-display' });

export const metadata: Metadata = {
  title: { default: 'Fofoqueiro', template: '%s · Fofoqueiro' },
  description: 'Câmeras de segurança ao vivo e gravadas, no navegador',
};

export const viewport: Viewport = { viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // O modo claro ou noturno é aplicado antes de o React assumir, e por isso a classe difere da do servidor
    <html lang="pt-BR" suppressHydrationWarning className={`${sans.variable} ${mono.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
