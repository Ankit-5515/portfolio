import type { NextConfig } from "next";
const config:NextConfig={
  devIndicators:false,
  images: {
    remotePatterns: [new URL("https://wnpfzmiwyiwayegmlsrt.supabase.co/storage/v1/object/public/portfolio-media/**")],
    qualities: [75, 85]
  },
  distDir:process.env.DIMENSION_TEST_BUILD_DIR||".next",
  experimental:{serverActions:{bodySizeLimit:"5mb"}},
  async headers(){return [{
    source:"/:path*",
    has:process.env.VERCEL_ENV === "preview" ? [] : [{type:"host",value:"(?:.+\\.)vercel\\.app"}],
    headers:[{key:"X-Robots-Tag",value:"noindex, nofollow"}]
  },{source:"/:path*",headers:[
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"X-Frame-Options",value:"DENY"},
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"}
  ]},{source:"/api/media/:path*",headers:[{key:"X-Frame-Options",value:"SAMEORIGIN"}]}];}
};
export default config;
