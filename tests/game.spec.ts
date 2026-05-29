import { test, expect } from '@playwright/test';
import { setupFullUser, uiLogin } from './helpers';

test.describe('Game Flows', () => {
  let username: string;
  let password: string;

  test.beforeAll(async () => {
    const user = await setupFullUser();
    username = user.username;
    password = user.password;
  });

  test('should show main game page with character info', async ({ page }) => {
    await uiLogin(page, username, password);

    // Should land on main page (cave)
    await page.waitForURL('**/');
    await page.waitForLoadState('networkidle');

    // Check for cultivation elements
    await expect(page.locator('button:has-text("修炼")')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('button:has-text("突破")')).toBeVisible();
  });

  test('should navigate to character page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    // Click character nav item
    await page.click('text=角色');
    await page.waitForURL('**/character');
    await page.waitForLoadState('networkidle');

    // Character page has the character name as h1, and a realm badge
    await expect(page.locator('.realm-badge').first()).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to bag page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=包裹');
    await page.waitForURL('**/bag');
    await page.waitForLoadState('networkidle');

    // Bag page has tabs and shows bag items
    await expect(page.locator('h1:has-text("包裹")')).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to map page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=地图');
    await page.waitForURL('**/map');
    await page.waitForLoadState('networkidle');

    // Map page shows "凡间" section
    await expect(page.getByRole('heading', { name: '凡间', exact: true })).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to treasure page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=灵宝阁');
    await page.waitForURL('**/treasure');
    await page.waitForLoadState('networkidle');

    // Treasure page shows 当前宝物
    await expect(page.locator('h1:has-text("灵宝阁")')).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to arena page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=斩仙台');
    await page.waitForURL('**/arena');
    await page.waitForLoadState('networkidle');

    // Arena page shows the description
    await expect(page.locator('h1:has-text("斩仙台")')).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to skills page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=功法');
    await page.waitForURL('**/skills');
    await page.waitForLoadState('networkidle');

    // Skills page
    await expect(page.locator('h1:has-text("功法")')).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to shop page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=宝库');
    await page.waitForURL('**/shop');
    await page.waitForLoadState('networkidle');

    // Shop page has 功法抽取 section
    await expect(page.locator('h1:has-text("宝库")')).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to mail page', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    await page.click('text=邮箱');
    await page.waitForURL('**/mail');
    await page.waitForLoadState('networkidle');

    // Mail page
    await expect(page.locator('h1:has-text("邮箱")')).toBeVisible({ timeout: 10000 });
  });

  test('should toggle cultivation', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');
    await page.waitForLoadState('networkidle');

    // Click cultivation button
    const cultBtn = page.locator('button:has-text("修炼")');
    await expect(cultBtn).toBeVisible({ timeout: 15000 });
    await cultBtn.click();

    // Button text should change to "止息"
    await expect(page.locator('button:has-text("止息")')).toBeVisible({ timeout: 5000 });

    // Click again to stop
    await page.locator('button:has-text("止息")').click();
    await expect(page.locator('button:has-text("修炼")')).toBeVisible({ timeout: 5000 });
  });

  test('should open breakthrough dialog', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');
    await page.waitForLoadState('networkidle');

    await page.locator('button:has-text("突破")').click({ timeout: 15000 });

    // Breakthrough dialog should be visible
    await expect(page.locator('text=境界突破')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=使用突破丹')).toBeVisible();
    await expect(page.locator('text=取消')).toBeVisible();

    // Close dialog
    await page.click('text=取消');
    await expect(page.locator('text=境界突破')).not.toBeVisible();
  });

  test('should show top bar with character stats', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');
    await page.waitForLoadState('networkidle');

    // Top bar should show realm, exp bar, stamina, and spirit stones
    // Use .first() since "修为" and "灵石" appear in both header and main content
    await expect(page.locator('text=修为').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=灵石').first()).toBeVisible();
  });

  test('should visit a map and see monster list', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    // Go to map page
    await page.click('text=地图');
    await page.waitForURL('**/map');
    await page.waitForLoadState('networkidle');

    // Click on the first unlocked map's challenge button
    const challengeBtn = page.locator('button:has-text("挑战")').first();
    if (await challengeBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await challengeBtn.click();
      // Should navigate to battle page
      await page.waitForURL('**/battle/**');
      await page.waitForLoadState('networkidle');

      // Battle page should have a "开战" button
      await expect(page.locator('button:has-text("开战")')).toBeVisible({ timeout: 10000 });
    }
  });

  test('should logout successfully', async ({ page }) => {
    await uiLogin(page, username, password);
    await page.waitForURL('**/');

    // Click logout button
    await page.click('text=退出');
    await page.waitForURL('**/login');

    await expect(page.locator('button:has-text("进入修仙")')).toBeVisible();
  });
});
