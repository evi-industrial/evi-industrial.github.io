import {defineConfig} from 'vite';
export default defineConfig({base:'./',build:{rollupOptions:{input:['modern.html','app.html']}}});
