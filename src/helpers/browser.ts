import { type Page } from 'puppeteer';

export type BrowserStealthHeaders = Record<string, string>;

export async function maskHeadlessUserAgent(page: Page): Promise<void> {
  const userAgent = await page.evaluate(() => navigator.userAgent);
  await page.setUserAgent(userAgent.replace('HeadlessChrome/', 'Chrome/'));
}

export async function configureBrowserStealth(page: Page): Promise<BrowserStealthHeaders> {
  const browserUserAgent = await page.evaluate(() => navigator.userAgent);
  const userAgent = browserUserAgent.replace('HeadlessChrome/', 'Chrome/');
  const chromeVersion = userAgent.match(/Chrome\/(\d+)/)?.[1] ?? '127';
  const headers = {
    'sec-ch-ua': `"Chromium";v="${chromeVersion}", "Not)A;Brand";v="99", "Google Chrome";v="${chromeVersion}"`,
    'sec-ch-ua-mobile': '?0',
    'sec-ch-ua-platform': '"Windows"',
    'accept-language': 'he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7',
  };

  await page.setUserAgent(userAgent);
  await page.setExtraHTTPHeaders(headers);
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    Object.defineProperty(navigator, 'language', { get: () => 'he-IL' });
    Object.defineProperty(navigator, 'languages', { get: () => ['he-IL', 'he', 'en-US', 'en'] });
  });

  return headers;
}

/**
 * Priorities for request interception. The higher the number, the higher the priority.
 * We want to let others to have the ability to override our interception logic therefore we hardcode them.
 */
export const interceptionPriorities = {
  abort: 1000,
  continue: 10,
};
