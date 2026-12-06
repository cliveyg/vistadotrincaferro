/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ['sharp'],
  // Photo uploads are sent as server action bodies; the default 1 MB limit is too small.
  experimental: {
    serverActions: { bodySizeLimit: '16mb' },
    // Middleware (used for language routing) also reads the upload body, and defaults to 10 MB.
    middlewareClientMaxBodySize: '16mb',
  },
};

export default nextConfig;
