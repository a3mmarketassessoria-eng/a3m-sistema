import type { MetadataRoute } from 'next'

// Deixa a equipe instalar o sistema no celular como app (PWA), com a logo da A3M.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'A3M Market',
    short_name: 'A3M',
    description: 'Sistema de operação da A3M Market',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#102419',
    theme_color: '#102419',
    lang: 'pt-BR',
    icons: [
      { src: '/icones/icone-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icones/icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
