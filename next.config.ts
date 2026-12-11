
import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import withPWAInit from "@ducanh2912/next-pwa";
import withBundleAnalyzer from "@next/bundle-analyzer";

// ============================================================
// ENVIRONMENT
// ============================================================

const isDev = process.env.NODE_ENV === "development";

// ============================================================
// BUNDLE ANALYZER
// Execute: ANALYZE=true npm run build
// ============================================================

const withAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

// ============================================================
// PWA CONFIGURATION
// ============================================================

const withPWA = withPWAInit({
  dest: "public",

  disable: isDev,

  register: true,

  cacheStartUrl: false,

  cacheOnFrontEndNav: false,

  aggressiveFrontEndNavCaching: false,

  reloadOnOnline: false,

  customWorkerSrc: "worker",

  fallbacks: {
    document: "/offline.html",
  },

  workboxOptions: {
    // Worker bundles are public assets; do not publish source maps with them.
    sourcemap: false,

    skipWaiting: true,

    clientsClaim: true,

    runtimeCaching: [
      // --------------------------------------------------------
      // APIs: não persistir respostas que podem conter dados do usuário.
      // Hooks offline tratam a indisponibilidade via IndexedDB.
      // --------------------------------------------------------
      {
        urlPattern: /^\/api\/.*/i,

        handler: "NetworkOnly",
      },

      // --------------------------------------------------------
      // Static assets - Cache First
      // --------------------------------------------------------

      {
        urlPattern: /\/_next\/static\/.*/i,

        handler: "CacheFirst",

        options: {
          cacheName: "static-cache",

          expiration: {
            maxEntries: 500,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          },
        },
      },

      // --------------------------------------------------------
      // Images - Cache First
      // --------------------------------------------------------

      {
        urlPattern: ({ url, sameOrigin }) =>
          sameOrigin &&
          /^\/(?:AppIcon(?:Sec)?\.ico|heatmap-(?:front|back)-lines\.svg|(?:next|vercel|window|globe|file)\.svg)$/i.test(url.pathname),

        handler: "CacheFirst",

        options: {
          cacheName: "image-cache",

          expiration: {
            maxEntries: 100,
            maxAgeSeconds: 30 * 24 * 60 * 60,
          },
        },
      },

      // --------------------------------------------------------
      // Google Fonts - Cache First
      // --------------------------------------------------------

      {
        urlPattern:
          /^https?:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,

        handler: "CacheFirst",

        options: {
          cacheName: "fonts-cache",

          expiration: {
            maxEntries: 20,
            maxAgeSeconds: 365 * 24 * 60 * 60,
          },
        },
      },

      // --------------------------------------------------------
      // Rota inicial dinâmica: nunca guardar conteúdo/redirect de sessão.
      // --------------------------------------------------------
      {
        urlPattern: /^https?:\/\/[^/]+\/$/i,

        handler: "NetworkOnly",

        options: {},
      },

      // --------------------------------------------------------
      // Páginas autenticadas ou com token: somente rede; offline usa a página genérica.
      // --------------------------------------------------------
      {
        urlPattern:
          /^https?:\/\/[^/]+\/(?:app|clients|exercises|client-tasks|client-assessments|calendar|feedback|profile|subscription|heatmap|hits-heatmap|leaderboard|conquistas|reset-password)(?:\/|\?|$)/i,

        handler: "NetworkOnly",

        // next-pwa injects its document fallback handler into this strategy.
        options: {},
      },

      // Apenas páginas públicas de autenticação podem ser armazenadas offline.
      {
        urlPattern:
          /^https?:\/\/[^/]+\/(?:login|register|forgot-password)(?:\/|\?|$)/i,

        handler: "NetworkFirst",

        options: {
          cacheName: "public-pages-cache",
          expiration: {
            maxEntries: 20,
            maxAgeSeconds: 24 * 60 * 60,
          },
          networkTimeoutSeconds: 3,
        },
      },
    ],
  },
});

// ============================================================
// NEXT.JS CONFIGURATION
// ============================================================

const nextConfig: NextConfig = {
  ...(process.env.E2E_SERVER === "true" ? { distDir: ".next-e2e" } : {}),

  serverExternalPackages: ["ioredis"],

  allowedDevOrigins: ["192.168.50.140"],

  // Keep the idle dev badge from covering mobile navigation; diagnostics still appear.
  devIndicators: false,

  // ----------------------------------------------------------
  // Performance
  // ----------------------------------------------------------

  compress: true,

  // Keep browser source maps out of production assets.
  productionBrowserSourceMaps: false,

  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
    ],
  },

  // ----------------------------------------------------------
  // Image Optimization
  // ----------------------------------------------------------

  images: {
    formats: ["image/avif", "image/webp"],

    remotePatterns: [
      { protocol: "https", hostname: "preview.redd.it" },
      { protocol: "https", hostname: "wallpapercave.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "media.licdn.com" },
      { protocol: "https", hostname: "i.imgur.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "wallpaperaccess.com" },
      { protocol: "https", hostname: "graph.facebook.com" },
      { protocol: "https", hostname: "platform-lookaside.fbsbx.com" },
      { protocol: "https", hostname: "pbs.twimg.com" },
      { protocol: "https", hostname: "abs.twimg.com" },
      { protocol: "https", hostname: "cdn.discordapp.com" },
      { protocol: "https", hostname: "media.discordapp.net" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.vimeocdn.com" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
      { protocol: "https", hostname: "cdn.jsdelivr.net" },
      { protocol: "https", hostname: "cdnjs.cloudflare.com" },
      { protocol: "https", hostname: "images.ctfassets.net" },
      { protocol: "https", hostname: "static.wikia.nocookie.net" },
      { protocol: "https", hostname: "w0.peakpx.com" },
      { protocol: "https", hostname: "treinomestre.com.br" },
      { protocol: "https", hostname: "utfs.io" },
      { protocol: "https", hostname: "*.ufs.sh", pathname: "/f/**" },
    ],
  },

  // ----------------------------------------------------------
  // SECURITY HEADERS
  // ----------------------------------------------------------

  async headers() {
    return [
      {
        source: "/:path*",

        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },

          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },

          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },

          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=()",
          },

          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },

          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },

          {
            key: "Strict-Transport-Security",
            value:
              "max-age=31536000; includeSubDomains; preload",
          },

        ],
      },

      // --------------------------------------------------------
      // Anti-indexing: private routes and APIs
      // --------------------------------------------------------

      {
        source: "/(api|app|private)/:path*",

        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow, noarchive",
          },
        ],
      },
    ];
  },

  // ----------------------------------------------------------
  // WEBPACK
  // ----------------------------------------------------------

  webpack: (config) => {
    config.module.rules.push({
      test: /\.(md|LICENSE)$/i,

      type: "asset/source",
    });

    return config;
  },
};
// ============================================================
// SENTRY CONFIGURATION
// ============================================================

const sentryWebpackPluginOptions = {
  org: process.env.SENTRY_ORG,

  project: process.env.SENTRY_PROJECT,

  silent: !process.env.CI,

  widenClientFileUpload: true,

  hideSourceMaps: true,

  deleteSourcemapsAfterUpload: true,

  webpack: {
    automaticVercelMonitors: true,

    reactComponentAnnotation: {
      enabled: true,
    },

    treeshake: {
      removeDebugLogging: true,
    },
  },

  release: {
    create: true,

    finalize: true,
  },
};

// ============================================================
// CONFIGURATION WRAPPERS
// Order: Analyzer -> PWA -> Sentry
// ============================================================

const analyzedConfig = withAnalyzer(nextConfig);

const pwaConfig = withPWA(analyzedConfig);

// ============================================================
// EXPORT
// ============================================================

export default process.env.SENTRY_DSN ||
  process.env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(
      pwaConfig,
      sentryWebpackPluginOptions
    )
  : pwaConfig;
