import { test, expect } from '@playwright/test';
import { registerApiUser, uiLogin } from './helpers';

test.describe('Auth Flows', () => {
  test('should show login page with correct elements', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('img[alt="道奕"]')).toBeVisible();
    await expect(page.locator('text=放置挂机 · 修仙之旅')).toBeVisible();
    await expect(page.locator('input[placeholder="请输入用户名"]')).toBeVisible();
    await expect(page.locator('input[placeholder="请输入密码"]')).toBeVisible();
    await expect(page.locator('button:has-text("进入修仙")')).toBeVisible();
  });

  test('should redirect unauthenticated user to login', async ({ page }) => {
    await page.goto('/');
    await page.waitForURL('**/login');
    expect(page.url()).toContain('/login');
  });

  test('should navigate to register page', async ({ page }) => {
    await page.goto('/login');
    await page.click('text=立即注册');
    await page.waitForURL('**/register');
    await expect(page.locator('text=踏入修仙之路')).toBeVisible();
  });

  test('should register a new user via UI', async ({ page }) => {
    const shortId = Date.now().toString(36).slice(-6);
    const username = `plr${shortId}`;
    const password = 'test123456';

    await page.goto('/register');
    await page.fill('input[placeholder="4-16位字母数字"]', username);
    await page.fill('input[placeholder="6-20位密码"]', password);
    await page.fill('input[placeholder="再次输入密码"]', password);
    await page.click('button:has-text("踏入修仙")');

    // After registration, should redirect to create-character
    await page.waitForURL('**/create-character');
    expect(page.url()).toContain('/create-character');
    await expect(page.locator('text=创建角色')).toBeVisible();
  });

  test('should show error for short password', async ({ page }) => {
    await page.goto('/register');
    await page.fill('input[placeholder="4-16位字母数字"]', 'testuser');
    await page.fill('input[placeholder="6-20位密码"]', '123');
    await page.fill('input[placeholder="再次输入密码"]', '123');
    await page.click('button:has-text("踏入修仙")');

    // Should show error message
    await expect(page.locator('text=密码至少6位')).toBeVisible();
  });

  test('should show error for mismatched passwords', async ({ page }) => {
    await page.goto('/register');
    await page.fill('input[placeholder="4-16位字母数字"]', 'testuser');
    await page.fill('input[placeholder="6-20位密码"]', 'test123456');
    await page.fill('input[placeholder="再次输入密码"]', 'different');
    await page.click('button:has-text("踏入修仙")');

    await expect(page.locator('text=两次密码不一致')).toBeVisible();
  });

  test('should login with existing user', async ({ page }) => {
    // Create user via API first
    const user = await registerApiUser();

    // Login via UI
    await uiLogin(page, user.username, user.password);

    // Should redirect to create-character (no character yet)
    await page.waitForURL('**/create-character');
    expect(page.url()).toContain('/create-character');
  });

  test('should show error for wrong credentials', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[placeholder="请输入用户名"]', 'nonexistent_user_xxx');
    await page.fill('input[placeholder="请输入密码"]', 'wrongpassword');
    await page.click('button:has-text("进入修仙")');

    // Wait for error message
    await expect(page.locator('text=用户名或密码错误')).toBeVisible({ timeout: 10000 });
  });
});
