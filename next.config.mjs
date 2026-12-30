/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pdfkit", "exceljs"],
  outputFileTracingIncludes: { "/**": ["./assets/fonts/**", "./supabase/seed/**"], "/api/kutlama/[id]": ["./assets/fonts/card/**"] },
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  images: { unoptimized: true },
  // Yılbaşı kartı: public/yilbasi/index.html (giriş gerektirmez)
  rewrites: async () => [{ source: "/yilbasi", destination: "/yilbasi/index.html" }],
};
export default nextConfig;
