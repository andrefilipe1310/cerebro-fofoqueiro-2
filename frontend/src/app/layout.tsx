// @path frontend/src/app/layout.tsx
// @owner frontend
// @responsibility Layout raiz: fontes, metadados e providers
import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import { THEME_SCRIPT } from '@/lib/utils/themeScript';
import './globals.css';
import { Providers } from './providers';

const sans = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: { default: 'Fofoqueiro', template: '%s · Fofoqueiro' },
  description: 'Câmeras de segurança ao vivo e gravadas, no navegador',
};

export const viewport: Viewport = { viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // O modo claro ou noturno é aplicado antes de o React assumir, e por isso a classe difere da do servidor
    <html lang="pt-BR" suppressHydrationWarning className={sans.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
