import type { NextConfig } from 'next';
import { ALLOWED_HOSTNAMES, SECURITY_HEADERS } from './config/app_config';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Lets `next dev` serve its dev assets to both loopback hostnames.
  allowedDevOrigins: [...ALLOWED_HOSTNAMES],
  // `trash` runs a helper .exe that sits next to its own files; bundling would move the code
  // away from the .exe, so load it straight from node_modules.
  serverExternalPackages: ['trash'],
  // Hardening on every response (SECURITY_HEADERS in config/app_config.ts): above all, no other
  // website may show this app inside a frame and trick clicks onto its buttons.
  async headers() {
    return [{ source: '/:path*', headers: [...SECURITY_HEADERS] }];
  },
};

export default nextConfig;
