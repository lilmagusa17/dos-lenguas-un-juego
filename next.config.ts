import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No image host needed: the app embeds YouTube and draws its own SVG icons.
};

export default nextConfig;
