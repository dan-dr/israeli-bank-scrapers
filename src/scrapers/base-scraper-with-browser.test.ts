import { type BrowserContext, type Page } from 'puppeteer';
import { CompanyTypes } from '../definitions';
import { extendAsyncTimeout, getTestsConfig } from '../tests/tests-utils';
import { BaseScraperWithBrowser } from './base-scraper-with-browser';

const testsConfig = getTestsConfig();

function isNoSandbox(browser: any) {
  const args = browser._process.spawnargs;
  return args.includes('--no-sandbox');
}

describe('Base scraper with browser', () => {
  beforeAll(() => {
    extendAsyncTimeout(); // The default timeout is 5 seconds per async test, this function extends the timeout value
  });

  xtest('should pass custom args to scraper if provided', async () => {
    const options = {
      ...testsConfig.options,
      companyId: 'test',
      showBrowser: false,
      args: [],
    };

    // avoid false-positive result by confirming that --no-sandbox is not a default flag provided by puppeteer
    let baseScraperWithBrowser = new BaseScraperWithBrowser(options);
    try {
      await baseScraperWithBrowser.initialize();
      // @ts-ignore
      expect(baseScraperWithBrowser.browser).toBeDefined();
      // @ts-ignore
      expect(isNoSandbox(baseScraperWithBrowser.browser)).toBe(false);
      await baseScraperWithBrowser.terminate(true);
    } catch (e) {
      await baseScraperWithBrowser.terminate(false);
      throw e;
    }

    // set --no-sandbox flag and expect it to be passed by puppeteer.lunch to the new created browser instance
    options.args = ['--no-sandbox', '--disable-gpu', '--window-size=1920x1080'];
    baseScraperWithBrowser = new BaseScraperWithBrowser(options);
    try {
      await baseScraperWithBrowser.initialize();
      // @ts-ignore
      expect(baseScraperWithBrowser.browser).toBeDefined();
      // @ts-ignore
      expect(isNoSandbox(baseScraperWithBrowser.browser)).toBe(true);
      await baseScraperWithBrowser.terminate(true);
    } catch (e) {
      await baseScraperWithBrowser.terminate(false);
      throw e;
    }
  });

  test('restores device trust before login', async () => {
    const setCookie = jest.fn().mockResolvedValue(undefined);
    const goto = jest.fn().mockResolvedValue(undefined);
    const page = {
      setCacheEnabled: jest.fn().mockResolvedValue(undefined),
      setViewport: jest.fn().mockResolvedValue(undefined),
      on: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
      setCookie,
      goto,
      evaluate: jest.fn().mockResolvedValue(undefined),
    } as unknown as Page;
    const browserContext = {
      newPage: jest.fn().mockResolvedValue(page),
    } as unknown as BrowserContext;
    const scraper = new BaseScraperWithBrowser({
      companyId: CompanyTypes.hapoalim,
      startDate: new Date(),
      browserContext,
      deviceTrustData: {
        cookies: [{ name: 'device', value: 'trusted', domain: '.bankhapoalim.co.il' }],
        localStorage: { trustedDevice: 'true' },
      },
    });

    await scraper.initialize();

    expect(setCookie).toHaveBeenCalledWith({
      name: 'device',
      value: 'trusted',
      domain: '.bankhapoalim.co.il',
    });
    expect(goto).toHaveBeenCalledWith('https://bankhapoalim.co.il', {
      waitUntil: 'domcontentloaded',
    });
  });

  test('continues when stored device trust is invalid', async () => {
    const page = {
      setCacheEnabled: jest.fn().mockResolvedValue(undefined),
      setViewport: jest.fn().mockResolvedValue(undefined),
      on: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
      setCookie: jest.fn().mockRejectedValue(new Error('invalid cookie')),
    } as unknown as Page;
    const browserContext = {
      newPage: jest.fn().mockResolvedValue(page),
    } as unknown as BrowserContext;
    const scraper = new BaseScraperWithBrowser({
      companyId: CompanyTypes.hapoalim,
      startDate: new Date(),
      browserContext,
      deviceTrustData: {
        cookies: [{ name: 'device', value: 'stale', domain: '.bankhapoalim.co.il' }],
        localStorage: {},
      },
    });

    await expect(scraper.initialize()).resolves.toBeUndefined();
  });
});
