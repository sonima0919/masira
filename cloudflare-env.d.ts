declare namespace Cloudflare { interface Env {
 AI_PROVIDER?:string; AI_TRIAL_ENABLED?:string; DB?:D1Database; BUCKET?:R2Bucket; OPENAI_API_KEY?:string; OPENAI_MODEL?:string; GEMINI_API_KEY?:string; GEMINI_MODEL?:string; GEMINI_ASSESSMENT_MODEL?:string; ADMIN_SETUP_TOKEN_SHA256?:string; TRUST_CHATGPT_AUTH_HEADERS?:string;
} }
