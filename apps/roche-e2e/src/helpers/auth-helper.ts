import { Page } from '@playwright/test';

/**
 * JWT Token Payload structure matching Google's ID token
 */
export interface TestTokenPayload {
  iss: string;
  azp: string;
  aud: string;
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
  picture?: string;
  given_name?: string;
  family_name?: string;
  iat: number;
  exp: number;
  jti?: string;
}

/**
 * Generates a valid JWT-like token for testing purposes
 * This mimics the structure of Google's ID token without actual cryptographic signing
 */
export function generateTestToken(overrides?: Partial<TestTokenPayload>): string {
  const now = Math.floor(Date.now() / 1000);

  const payload: TestTokenPayload = {
    iss: 'https://accounts.google.com',
    azp: '138999262319-tpmoin4g57eannva0ta28fdh3errgqn1.apps.googleusercontent.com',
    aud: '138999262319-tpmoin4g57eannva0ta28fdh3errgqn1.apps.googleusercontent.com',
    sub: '123456789012345678901',
    email: 'test@example.com',
    email_verified: true,
    name: 'Test User',
    picture: 'https://lh3.googleusercontent.com/a/default-user',
    given_name: 'Test',
    family_name: 'User',
    iat: now,
    exp: now + 3600, // 1 hour from now
    jti: 'test-jwt-id',
    ...overrides,
  };

  // Create a simple base64-encoded JWT structure (header.payload.signature)
  const header = { alg: 'RS256', kid: 'test-key-id', typ: 'JWT' };

  const base64UrlEncode = (obj: object): string => {
    return Buffer.from(JSON.stringify(obj))
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  };

  const encodedHeader = base64UrlEncode(header);
  const encodedPayload = base64UrlEncode(payload);
  const fakeSignature = base64UrlEncode({ signature: 'test-signature' });

  return `${encodedHeader}.${encodedPayload}.${fakeSignature}`;
}

/**
 * Injects an authentication token directly into localStorage
 * This bypasses the Google OAuth flow for testing authenticated states
 */
export async function injectAuthToken(page: Page, tokenOverrides?: Partial<TestTokenPayload>): Promise<void> {
  const token = generateTestToken(tokenOverrides);

  await page.evaluate((authToken) => {
    localStorage.setItem('google_auth_token', authToken);
  }, token);
}

/**
 * Clears authentication from localStorage
 * Note: Page must be navigated to a page before calling this
 */
export async function clearAuth(page: Page): Promise<void> {
  try {
    await page.evaluate(() => {
      localStorage.removeItem('google_auth_token');
    });
  } catch (error) {
    // Ignore security errors - localStorage not accessible yet
    // This is fine since we haven't navigated to a page yet
  }
}

/**
 * Gets the current auth token from localStorage
 */
export async function getAuthToken(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    return localStorage.getItem('google_auth_token');
  });
}

/**
 * Generates an expired token for testing token expiration scenarios
 */
export function generateExpiredToken(overrides?: Partial<TestTokenPayload>): string {
  const now = Math.floor(Date.now() / 1000);

  return generateTestToken({
    iat: now - 7200, // 2 hours ago
    exp: now - 3600, // 1 hour ago (expired)
    ...overrides,
  });
}

/**
 * Injects an expired token for testing expired token handling
 */
export async function injectExpiredToken(page: Page, tokenOverrides?: Partial<TestTokenPayload>): Promise<void> {
  const token = generateExpiredToken(tokenOverrides);

  await page.evaluate((authToken) => {
    localStorage.setItem('google_auth_token', authToken);
  }, token);
}
