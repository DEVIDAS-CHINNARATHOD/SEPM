/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['mongodb', 'qrcode'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
