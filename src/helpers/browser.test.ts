import { type Page } from 'puppeteer';
import { configureBrowserStealth } from './browser';

describe('configureBrowserStealth', () => {
  test('uses a coherent non-headless user agent and client hints', async () => {
    const setUserAgent = jest.fn().mockResolvedValue(undefined);
    const setExtraHTTPHeaders = jest.fn().mockResolvedValue(undefined);
    const evaluateOnNewDocument = jest.fn().mockResolvedValue(undefined);
    const page = {
      evaluate: jest.fn().mockResolvedValue('Mozilla/5.0 AppleWebKit/537.36 HeadlessChrome/140.0.0.0 Safari/537.36'),
      setUserAgent,
      setExtraHTTPHeaders,
      evaluateOnNewDocument,
    } as unknown as Page;

    const headers = await configureBrowserStealth(page);

    expect(setUserAgent).toHaveBeenCalledWith('Mozilla/5.0 AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36');
    expect(headers).toMatchObject({
      'sec-ch-ua-mobile': '?0',
      'sec-ch-ua-platform': '"Windows"',
    });
    expect(headers['sec-ch-ua']).toContain('v="140"');
    expect(setExtraHTTPHeaders).toHaveBeenCalledWith(headers);
    expect(evaluateOnNewDocument).toHaveBeenCalledTimes(1);
  });
});
