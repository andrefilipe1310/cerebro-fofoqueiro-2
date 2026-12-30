// @path frontend/next.config.js
// @owner frontend
// @responsibility Configuração do Next.js 15 App Router
// @see docs/TECH_STACK.md#frontend

/** @type {import('next').NextConfig} */
const nextConfig = {
  // standalone apenas no Docker — cria symlinks que o Windows bloqueia sem Developer Mode
  ...(process.env.NEXT_BUILD_STANDALONE === 'true' ? { output: 'standalone' } : {}),
  reactStrictMode: true,
  async redirects() {
    return [{ source: '/', destination: '/mosaic', permanent: false }];
  },
  // Ninguém usa next/image aqui: desligado, o endereço /_next/image responde 404 e deixa de ser alvo
  images: { unoptimized: true },
};

module.exports = nextConfig;
