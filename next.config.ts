import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // Uploads grandes vão direto do navegador para o Supabase; server actions só levam texto.
    serverActions: { bodySizeLimit: '2mb' },
  },
}

export default nextConfig
