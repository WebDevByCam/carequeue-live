/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  transpilePackages: ["@carequeue/shared"],
  // Static export produces /out — ideal for S3, CloudFront, or Vercel.
  // Client-side routing works because every page generates its own HTML.
};

module.exports = nextConfig;
