import { test, expect } from '@playwright/test';
import { injectAuthToken, clearAuth, getAuthToken, injectExpiredToken } from './helpers/auth-helper';

test.describe('Google OAuth Authentication', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await clearAuth(page);
  });

  test.describe('Login Flow', () => {
    test('should display login page with Google Sign-In button', async ({ page }) => {
      await page.goto('/login');

      await expect(page).toHaveURL(/.*login/);

      // Note: The actual Google button is rendered by Google's script
      const googleButtonContainer = page.locator('.google-button-container');
      await expect(googleButtonContainer).toBeVisible();
    });

    test('should initialize Google Auth on login page', async ({ page }) => {
      await page.goto('/login');

      // Wait for Google script to load and initialize
      await page.waitForFunction(() => typeof (window as any).google !== 'undefined', { timeout: 5000 });

      // Verify Google Auth is initialized (the button should be rendered)
      // Google renders an iframe inside the container
      const googleButtonContainer = page.locator('.google-button-container');
      await expect(googleButtonContainer).toBeVisible();

      // Check if Google's iframe is present (this indicates the button was rendered)
      const googleIframe = page.locator('iframe[src*="accounts.google.com"]');
      await expect(googleIframe).toBeAttached();
    });

    test('should redirect authenticated user from login to profile', async ({ page }) => {
      // First, inject a valid token
      await page.goto('/');
      await injectAuthToken(page);

      // Now try to visit login page
      await page.goto('/login');

      // Should be redirected to profile
      await expect(page).toHaveURL(/.*profile/);
    });
  });

  test.describe('Token Injection (Simulating Successful OAuth)', () => {
    test('should successfully authenticate with injected token', async ({ page }) => {
      // Navigate to the app
      await page.goto('/');

      // Inject a valid auth token (simulating successful OAuth)
      await injectAuthToken(page, {
        email: 'playwright@test.com',
        name: 'Playwright Test User',
        given_name: 'Playwright',
        family_name: 'Test',
      });

      // Reload to trigger auth initialization
      await page.reload();

      // Should be able to access protected route
      await page.goto('/profile');
      await expect(page).toHaveURL(/.*profile/);

      // Verify user information is displayed
      await expect(page.locator('text=playwright@test.com')).toBeVisible();
      await expect(page.locator('text=Playwright Test User')).toBeVisible();
    });

    test('should store token in localStorage', async ({ page }) => {
      await page.goto('/');

      // Inject token
      await injectAuthToken(page);

      // Verify token is in localStorage
      const token = await getAuthToken(page);
      expect(token).toBeTruthy();
      expect(token).toContain('.'); // JWT format (has dots)
    });

    test('should decode and use token data', async ({ page }) => {
      await page.goto('/');

      // Inject token with specific user data
      await injectAuthToken(page, {
        email: 'specific@example.com',
        name: 'Specific User',
        sub: '999888777',
      });

      // Navigate to profile
      await page.goto('/profile');

      // Verify the injected user data is displayed
      await expect(page.locator('text=specific@example.com')).toBeVisible();
      await expect(page.locator('text=Specific User')).toBeVisible();
      await expect(page.locator('text=999888777')).toBeVisible();
    });
  });

  test.describe('Protected Routes', () => {
    test('should block unauthenticated access to profile', async ({ page }) => {
      // Try to access profile without authentication
      await page.goto('/profile');

      // Should be redirected to login
      await expect(page).toHaveURL(/.*login/);
    });

    test('should preserve return URL when redirecting to login', async ({ page }) => {
      // Try to access profile without authentication
      await page.goto('/profile');

      // Should be redirected to login with returnUrl parameter
      await expect(page).toHaveURL(/.*login.*returnUrl/);

      // Verify the return URL is correct
      const url = new URL(page.url());
      expect(url.searchParams.get('returnUrl')).toBe('/profile');
    });

    test('should allow authenticated access to profile', async ({ page }) => {
      await page.goto('/');

      // Inject valid token
      await injectAuthToken(page);

      // Access protected route
      await page.goto('/profile');

      // Should successfully access profile
      await expect(page).toHaveURL(/.*profile/);
      await expect(page.locator('h1')).toContainText('Test User');
    });
  });

  test.describe('Token Expiration', () => {
    test('should handle expired token by redirecting to login', async ({ page }) => {
      await page.goto('/');

      // Inject expired token
      await injectExpiredToken(page);

      // Try to access protected route
      await page.goto('/profile');

      // Should be redirected to login
      await expect(page).toHaveURL(/.*login/);
    });

    test('should remove expired token from localStorage', async ({ page }) => {
      await page.goto('/');

      // Inject expired token
      await injectExpiredToken(page);

      // Reload page to trigger token validation
      await page.reload();

      // Navigate to login (which will initialize auth and check token)
      await page.goto('/login');

      // Wait a moment for auth service to initialize
      await page.waitForTimeout(500);

      // Token should be removed
      const token = await getAuthToken(page);
      expect(token).toBeNull();
    });
  });

  test.describe('Logout', () => {
    test('should successfully logout user', async ({ page }) => {
      // First, authenticate
      await page.goto('/');
      await injectAuthToken(page);
      await page.goto('/profile');

      // Verify we're on profile page
      await expect(page).toHaveURL(/.*profile/);

      // Click logout button
      await page.locator('button:has-text("Sign Out")').click();

      // Should be redirected to login page
      await expect(page).toHaveURL(/.*login/);
    });

    test('should clear token from localStorage on logout', async ({ page }) => {
      // First, authenticate
      await page.goto('/');
      await injectAuthToken(page);
      await page.goto('/profile');

      // Verify token exists
      let token = await getAuthToken(page);
      expect(token).toBeTruthy();

      // Logout
      await page.locator('button:has-text("Sign Out")').click();

      // Wait for redirect
      await page.waitForURL(/.*login/);

      // Token should be cleared
      token = await getAuthToken(page);
      expect(token).toBeNull();
    });

    test('should prevent access to protected routes after logout', async ({ page }) => {
      // First, authenticate
      await page.goto('/');
      await injectAuthToken(page);
      await page.goto('/profile');

      // Logout
      await page.locator('button:has-text("Sign Out")').click();
      await page.waitForURL(/.*login/);

      // Try to access protected route again
      await page.goto('/profile');

      // Should be redirected back to login
      await expect(page).toHaveURL(/.*login/);
    });
  });
});
