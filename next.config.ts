import type { NextConfig } from "next";
const config:NextConfig={
  devIndicators:false,
  distDir:process.env.DIMENSION_TEST_BUILD_DIR||".next",
  experimental:{serverActions:{bodySizeLimit:"5mb"}},
  async headers(){return [{source:"/:path*",headers:[
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"X-Frame-Options",value:"DENY"},
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"}
  ]},{source:"/api/media/:path*",headers:[{key:"X-Frame-Options",value:"SAMEORIGIN"}]}];}
};
export default config;
