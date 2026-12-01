import puppeteer from 'puppeteer-core';

export const FIREFOX_PATH =
  process.env.SEANCE_FIREFOX ||
  '/usr/bin/firefox'; // set SEANCE_FIREFOX to use another build (we used Firefox 161)
const CHROME_PATH = process.env.SEANCE_CHROME || '/usr/bin/google-chrome';

export async function runFirefoxMv2(extDir: string, proxyPort: number): Promise<string[]> {
  const ffPrefs = {
    'network.proxy.type': 1,
    'network.proxy.http': '127.0.0.1',
    'network.proxy.http_port': proxyPort,
    'network.proxy.ssl': '127.0.0.1',
    'network.proxy.ssl_port': proxyPort,
    'network.proxy.allow_hijacking_localhost': true,
    'network.stricttransportsecurity.preloadlist': false,
  };

  const browser = await puppeteer.launch({
    browser: 'firefox',
    headless: true,
    acceptInsecureCerts: true,
    executablePath: FIREFOX_PATH,
    extraPrefsFirefox: ffPrefs,
  });

  try {
    await browser.installExtension(extDir);
  } catch (e) {
    const msg = `Firefox extension install failed: ${(e as Error).message}`;
    console.error(msg);
    throw new Error(msg);
  }

  // Give extension time to initialize
  await new Promise((r) => setTimeout(r, 1500));

  const page = await browser.newPage();
  await page.goto('https://mail.google.com/mail/u/0/').catch((e) =>
    console.log('Firefox goto error:', e.message)
  );

  await new Promise((r) => setTimeout(r, 3000));

  // Extract hits from fixture server (we'll get these via IPC in real impl)
  // For now, return empty array - hits are tracked in fixture-server
  await browser.close();

  return [];
}

export async function runChromeMv3(extDir: string | null, proxyPort: number): Promise<string[]> {
  const args = [
    '--proxy-server=http://127.0.0.1:' + proxyPort,
    '--ignore-certificate-errors',
    '--no-sandbox',
  ];

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    pipe: true,
    enableExtensions: true,
    acceptInsecureCerts: true,
    args,
  });

  if (extDir) {
    try {
      await browser.installExtension(extDir);
    } catch (e) {
      const msg = `Chrome extension install failed: ${(e as Error).message}`;
      console.error(msg);
      throw new Error(msg);
    }
  }

  // Give extension time to initialize
  await new Promise((r) => setTimeout(r, 1500));

  const page = await browser.newPage();
  await page.goto('https://mail.google.com/mail/u/0/').catch((e) =>
    console.log('Chrome goto error:', e.message)
  );

  await new Promise((r) => setTimeout(r, 3000));

  await browser.close();

  return [];
}
