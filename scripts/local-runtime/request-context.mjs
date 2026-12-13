import {AsyncLocalStorage} from 'node:async_hooks';
const requests=new AsyncLocalStorage();
export function withRequest(request,callback){return requests.run(request,callback);}
export async function headers(){const request=requests.getStore();if(!request)throw new Error('No active HTTP request');return new Headers(request.headers);}
export function redirect(location){const error=new Error('HTTP redirect');error.redirect=location;throw error;}
