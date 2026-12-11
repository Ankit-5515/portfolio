import { expect, test as base, type BrowserContext } from "@playwright/test";

const hydrationDiagnostic = /\ba tree hydrated\b|\bhydration (?:failed|error|mismatch)\b|\berror while hydrating\b|\bminified react error #(?:418|422|423|425)\b/i;

export const test = base.extend<{ watchHydration: (context: BrowserContext) => void }>({
  watchHydration: async ({ browserName }, runTest) => {
    const diagnostics: string[] = [];
    function record(message: string, url?: string) {
      if (hydrationDiagnostic.test(message)) diagnostics.push(url ? `${url}\n${message}` : message);
    }
    await runTest(context => {
      context.on("console", message => {
        if (message.type() === "error" || message.type() === "warning") {
          record(message.text(), message.page()?.url());
        }
      });
      context.on("weberror", error => record(error.error().message, error.page()?.url()));
    });
    expect(diagnostics, `React hydration diagnostics in ${browserName}`).toEqual([]);
  },
  context: async ({ context, watchHydration }, runTest) => {
    watchHydration(context);
    await runTest(context);
  },
});
