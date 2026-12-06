/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // Photo uploads are sent as server action bodies; the default 1 MB limit is too small.
  experimental: {
    serverActions: { bodySizeLimit: '16mb' },
  },
};

export default nextConfig;
