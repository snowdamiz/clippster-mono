import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
export default defineConfig({plugins:[react(),tailwindcss()],resolve:{alias:[
{find:'@/hooks/useAuth',replacement:path.resolve('offer-preview/auth.tsx')},
{find:'@/lib/api',replacement:path.resolve('offer-preview/api.ts')},
{find:'@',replacement:path.resolve('src')},
]},build:{rollupOptions:{input:path.resolve('offer-preview/index.html')}},server:{host:'127.0.0.1',port:5188,strictPort:true}})
