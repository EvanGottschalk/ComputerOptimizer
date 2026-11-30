import type { NextConfig } from 'next';
import { ALLOWED_HOSTNAMES } from './config/app_config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets `next dev` serve its dev assets to both loopback hostnames.
  allowedDevOrigins: [...ALLOWED_HOSTNAMES],
};

export default nextConfig;
