import HapoalimScraper from './hapoalim';
import { maybeTestCompanyAPI, extendAsyncTimeout, getTestsConfig, exportTransactions } from '../tests/tests-utils';
import { CompanyTypes, SCRAPERS } from '../definitions';
import { BaseScraperWithBrowser, LoginResults } from './base-scraper-with-browser';
import { ScraperErrorTypes } from './errors';

const COMPANY_ID = 'hapoalim'; // TODO this property should be hard-coded in the provider
const testsConfig = getTestsConfig();

describe('Hapoalim legacy scraper', () => {
  beforeAll(() => {
    extendAsyncTimeout(); // The default timeout is 5 seconds per async test, this function extends the timeout value
  });

  test('should expose login fields in scrapers constant', () => {
    expect(SCRAPERS.hapoalim).toBeDefined();
    expect(SCRAPERS.hapoalim.loginFields).toContain('userCode');
    expect(SCRAPERS.hapoalim.loginFields).toContain('password');
  });

  test('reports when an OTP retriever is required', async () => {
    const loginSpy = jest.spyOn(BaseScraperWithBrowser.prototype, 'login').mockResolvedValueOnce({
      success: false,
      errorType: ScraperErrorTypes.TwoFactorRetrieverMissing,
    });
    const scraper = new HapoalimScraper({
      companyId: CompanyTypes.hapoalim,
      startDate: new Date(),
    });

    await expect(scraper.login({ userCode: 'user', password: 'password' })).resolves.toMatchObject({
      success: false,
      errorType: ScraperErrorTypes.TwoFactorRetrieverMissing,
    });

    loginSpy.mockRestore();
  });

  maybeTestCompanyAPI(COMPANY_ID, config => config.companyAPI.invalidPassword)(
    'should fail on invalid user/password"',
    async () => {
      const options = {
        ...testsConfig.options,
        companyId: COMPANY_ID,
      };

      const scraper = new HapoalimScraper(options);

      const result = await scraper.scrape({ userCode: 'e10s12', password: '3f3ss3d' });

      expect(result).toBeDefined();
      expect(result.success).toBeFalsy();
      expect(result.errorType).toBe(LoginResults.InvalidPassword);
    },
  );

  maybeTestCompanyAPI(COMPANY_ID)('should scrape transactions"', async () => {
    const options = {
      ...testsConfig.options,
      companyId: COMPANY_ID,
    };

    const scraper = new HapoalimScraper(options);
    const result = await scraper.scrape(testsConfig.credentials.hapoalim);
    expect(result).toBeDefined();
    const error = `${result.errorType || ''} ${result.errorMessage || ''}`.trim();
    expect(error).toBe('');
    expect(result.success).toBeTruthy();

    exportTransactions(COMPANY_ID, result.accounts || []);
  });
});
