/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  transpilePackages: ["@carequeue/shared"],
  // trailingSlash: true makes Next.js output patient/index.html instead of
  // patient.html. S3 static website hosting serves index.html for directory
  // paths, so /patient/ resolves correctly without CloudFront error pages.
};

module.exports = nextConfig;
