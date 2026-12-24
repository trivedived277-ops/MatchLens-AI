import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
const csp="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://raw.githubusercontent.com; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
export default defineConfig({
 plugins:[react(),{name:'production-csp',apply:'build',transformIndexHtml(){return [{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:csp},injectTo:'head-prepend'}]}}],
 base:'./',build:{assetsInlineLimit:200000}
});
