/** Headless Chrome for PDF (local + Vercel via @sparticuz/chromium). */

export async function launchBrowser() {
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_VERSION);

  if (isServerless) {
    const chromiumModule = await import("@sparticuz/chromium");
    const puppeteer = await import("puppeteer-core");
    const chromium = chromiumModule.default ?? chromiumModule;

    try {
      chromium.setGraphicsMode = false;
    } catch {
      /* optional */
    }
    try {
      chromium.setHeadlessMode = true;
    } catch {
      /* optional */
    }

    const executablePath = await chromium.executablePath();

    return puppeteer.default.launch({
      args: [...(chromium.args ?? []), "--disable-dev-shm-usage"],
      defaultViewport: chromium.defaultViewport ?? { width: 1280, height: 900 },
      executablePath,
      headless: chromium.headless ?? true,
    });
  }

  try {
    const puppeteer = await import("puppeteer");
    return puppeteer.default.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  } catch {
    const puppeteer = await import("puppeteer-core");
    const execPath =
      process.env.PUPPETEER_EXECUTABLE_PATH ||
      (process.platform === "darwin"
        ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
        : process.platform === "win32"
          ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
          : "/usr/bin/google-chrome");
    return puppeteer.default.launch({
      executablePath: execPath,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  }
}
