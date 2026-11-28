/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: { "/**": ["./assets/fonts/**", "./supabase/seed/**"] },
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  images: { unoptimized: true },
};
export default nextConfig;
