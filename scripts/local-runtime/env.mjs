// The application imports the same binding names as its Cloudflare Worker.
export const env=Object.create(null);
export function configureBindings(bindings){for(const key of Object.keys(env))delete env[key];Object.assign(env,bindings);}
