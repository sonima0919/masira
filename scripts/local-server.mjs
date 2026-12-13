// No framework installation is required. The existing API routes are executed unchanged.
import {register} from 'node:module';
import {useWindowsGeminiProxy} from './local-runtime/windows-gemini-proxy.mjs';
register(new URL('./local-runtime/loader.mjs',import.meta.url));
const {startServer}=await import('./local-runtime/server.mjs');
await useWindowsGeminiProxy();
const app=await startServer();
let stopping=false;
const stop=async()=>{if(stopping)return;stopping=true;await app.close();process.exitCode=0;};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
