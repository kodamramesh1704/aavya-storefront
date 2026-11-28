/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    // Product images uploaded from the admin live in Supabase Storage.
    remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' }],
  },
  // Admin image uploads go through server actions (images are resized server-side).
  experimental: { serverActions: { bodySizeLimit: '5mb' } },
  // Always render metadata in <head> (not streamed) so every crawler and audit tool sees it.
  htmlLimitedBots: /.*/,
};
export default nextConfig;
