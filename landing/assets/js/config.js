// API is served from the same origin (Vercel serverless functions under /api).
// Empty base = relative requests, so this works on the deployed site and behind
// any custom domain without a hardcoded host.
export const API_BASE_URL = "";
