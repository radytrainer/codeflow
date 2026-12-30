import type { NextConfig } from "next";
const dev = process.env.NODE_ENV !== "production";
const firebase = process.env.AUTH_PROVIDER === "firebase";
const csp = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}${firebase ? " https://apis.google.com" : ""}`,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:", "worker-src 'self' blob:",
  `connect-src 'self'${dev ? " ws:" : ""}${firebase ? " https://identitytoolkit.googleapis.com https://securetoken.googleapis.com" : ""}`,
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");
// Student JavaScript runs in this worker. Its own policy blocks every network request.
const sandbox = "default-src 'none'; script-src 'unsafe-eval'";
const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false,
  serverExternalPackages: ["pyodide"],
  outputFileTracingIncludes: { "/api/**": ["./node_modules/pyodide/*.{mjs,wasm,zip,json}"] },
  async headers() {
    return [
      { source: "/((?!workers/).*)", headers: [
        { key: "Content-Security-Policy", value: csp }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ] },
      { source: "/workers/javascript.js", headers: [{ key: "Content-Security-Policy", value: sandbox }, { key: "X-Content-Type-Options", value: "nosniff" }] },
      { source: "/workers/python.js", headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'" }, { key: "X-Content-Type-Options", value: "nosniff" }] },
      { source: "/(pyodide|monaco)/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ];
  },
};
export default config;
