import { type Page } from 'puppeteer';

const JSON_CONTENT_TYPE = 'application/json';
const AUTOMATION_BLOCK_MARKERS = ['block automation', 'sorry, you have been blocked'];

type PageFetchResponse = {
  body: string | null;
  status: number;
};

export class AutomationBlockedError extends Error {
  override name = 'AutomationBlockedError';
}

export class ProviderRateLimitError extends Error {
  override name = 'ProviderRateLimitError';
}

function responseSnippet(body: string) {
  return body.replace(/\s+/g, ' ').trim().slice(0, 200);
}

function assertRequestNotBlocked(url: string, { body, status }: PageFetchResponse) {
  if (body === null) return;

  const snippet = responseSnippet(body);
  const isAutomationBlock = AUTOMATION_BLOCK_MARKERS.some(marker => body.toLowerCase().includes(marker));
  if (isAutomationBlock) {
    throw new AutomationBlockedError(
      `Provider blocked the automated request. url: ${url}, status: ${status}, body: ${snippet}`,
    );
  }
  if (status === 429) {
    throw new ProviderRateLimitError(`Provider rate limited the request. url: ${url}, status: ${status}`);
  }
}

function getJsonHeaders() {
  return {
    Accept: JSON_CONTENT_TYPE,
    'Content-Type': JSON_CONTENT_TYPE,
  };
}

export async function fetchGet<TResult>(url: string, extraHeaders: Record<string, any>): Promise<TResult> {
  let headers = getJsonHeaders();
  if (extraHeaders) {
    headers = Object.assign(headers, extraHeaders);
  }
  const request = {
    method: 'GET',
    headers,
  };
  const fetchResult = await fetch(url, request);

  if (fetchResult.status !== 200) {
    throw new Error(`sending a request to the institute server returned with status code ${fetchResult.status}`);
  }

  return fetchResult.json();
}

export async function fetchPost<TResult = any>(
  url: string,
  data: Record<string, any>,
  extraHeaders: Record<string, any> = {},
): Promise<TResult> {
  const request = {
    method: 'POST',
    headers: { ...getJsonHeaders(), ...extraHeaders },
    body: JSON.stringify(data),
  };
  const result = await fetch(url, request);
  return result.json();
}

export async function fetchGraphql<TResult>(
  url: string,
  query: string,
  variables: Record<string, unknown> = {},
  extraHeaders: Record<string, any> = {},
): Promise<TResult> {
  const result = await fetchPost(url, { operationName: null, query, variables }, extraHeaders);
  if (result.errors?.length) {
    throw new Error(result.errors[0].message);
  }
  return result.data as Promise<TResult>;
}

export async function fetchGetWithinPage<TResult>(
  page: Page,
  url: string,
  ignoreErrors = false,
): Promise<TResult | null> {
  const response = await page.evaluate(async innerUrl => {
    let response: Response | undefined;
    try {
      response = await fetch(innerUrl, { credentials: 'include' });
      if (response.status === 204) {
        return { body: null, status: response.status };
      }
      return { body: await response.text(), status: response.status };
    } catch (e) {
      throw new Error(
        `fetchGetWithinPage error: ${e instanceof Error ? `${e.message}\n${e.stack}` : String(e)}, url: ${innerUrl}, status: ${response?.status}`,
      );
    }
  }, url);
  assertRequestNotBlocked(url, response);
  const { body: result, status } = response;
  if (result !== null) {
    try {
      return JSON.parse(result);
    } catch (e) {
      if (!ignoreErrors) {
        throw new Error(
          `fetchGetWithinPage parse error: ${e instanceof Error ? `${e.message}\n${e.stack}` : String(e)}, url: ${url}, result: ${result}, status: ${status}`,
        );
      }
    }
  }
  return null;
}

export async function fetchPostWithinPage<TResult>(
  page: Page,
  url: string,
  data: Record<string, any>,
  extraHeaders: Record<string, any> = {},
  ignoreErrors = false,
): Promise<TResult | null> {
  const response = await page.evaluate(
    async (innerUrl: string, innerData: Record<string, any>, innerExtraHeaders: Record<string, any>) => {
      const response = await fetch(innerUrl, {
        method: 'POST',
        body: JSON.stringify(innerData),
        credentials: 'include',

        headers: Object.assign(
          { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
          innerExtraHeaders,
        ),
      });
      if (response.status === 204) {
        return { body: null, status: response.status };
      }
      return { body: await response.text(), status: response.status };
    },
    url,
    data,
    extraHeaders,
  );
  assertRequestNotBlocked(url, response);
  const { body: result, status } = response;
  try {
    if (result !== null) {
      return JSON.parse(result);
    }
  } catch (e) {
    if (!ignoreErrors) {
      throw new Error(
        `fetchPostWithinPage parse error: ${e instanceof Error ? `${e.message}\n${e.stack}` : String(e)}, url: ${url}, result: ${responseSnippet(result ?? '')}, status: ${status}`,
      );
    }
  }
  return null;
}
