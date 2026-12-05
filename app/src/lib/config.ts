// Same-origin serverless API (Vercel functions under /api). Empty base keeps
// requests relative; local dev overrides via VITE_API_BASE_URL.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? "";
