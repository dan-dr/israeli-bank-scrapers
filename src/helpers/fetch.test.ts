import { type Page } from 'puppeteer';
import { AutomationBlockedError, ProviderRateLimitError, fetchGetWithinPage, fetchPostWithinPage } from './fetch';

function pageReturning(body: string | null, status: number) {
  return {
    evaluate: jest.fn().mockResolvedValue({ body, status }),
  } as unknown as Page;
}

describe('page fetch helpers', () => {
  test('classifies known automation block responses', async () => {
    const page = pageReturning('<html>Sorry, you have been blocked</html>', 403);

    await expect(fetchGetWithinPage(page, 'https://provider.test/login')).rejects.toThrow(AutomationBlockedError);
    await expect(fetchGetWithinPage(page, 'https://provider.test/login')).rejects.toThrow('status: 403');
  });

  test('classifies a bare 429 response as rate limiting', async () => {
    const page = pageReturning('Too many requests', 429);

    await expect(fetchPostWithinPage(page, 'https://provider.test/api', {})).rejects.toThrow(ProviderRateLimitError);
  });

  test('detects an automation block returned from a POST request', async () => {
    const page = pageReturning('Block Automation', 429);

    await expect(fetchPostWithinPage(page, 'https://provider.test/api', {})).rejects.toThrow(AutomationBlockedError);
  });

  test('parses successful JSON responses', async () => {
    const page = pageReturning('{"ok":true}', 200);

    await expect(fetchGetWithinPage<{ ok: boolean }>(page, 'https://provider.test/api')).resolves.toEqual({
      ok: true,
    });
  });
});
