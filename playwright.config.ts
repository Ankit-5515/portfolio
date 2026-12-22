import { defineConfig,devices } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
const production=process.env.DIMENSION_E2E_PRODUCTION==="1";
const testPassword=process.env.DIMENSION_E2E_OWNER_PASSWORD??randomBytes(24).toString("base64url");
process.env.DIMENSION_E2E_OWNER_PASSWORD=testPassword;
export default defineConfig({
  testDir:"./e2e",
  timeout:90_000,
  workers:1,
  use:{baseURL:"http://127.0.0.1:3210",channel:process.env.PLAYWRIGHT_CHANNEL||undefined,
    launchOptions:{...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{}),...(process.env.DIMENSION_E2E_SOFTWARE_GL?{args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]}:{})}},
  projects:[{name:"chromium",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}],
  webServer:{command:`npm run ${production?"start":"dev"} -- --hostname 127.0.0.1 --port 3210`,url:"http://127.0.0.1:3210",
    env:{
      ...(production?{}:{DIMENSION_TEST_BUILD_DIR:".next-e2e"}),
      DIMENSION_LOCAL_STUDIO:"1",
      DIMENSION_DATA_DIR:join(tmpdir(),`dimension-test-${randomBytes(12).toString("hex")}`),
      DIMENSION_OWNER_PASSWORD:testPassword,
      NEXT_PUBLIC_SUPABASE_URL:"",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:""
    },reuseExistingServer:false,timeout:300_000}
});
