import { test, expect } from '@playwright/test';
import { registerApiUser, uiLogin, uiCreateCharacter } from './helpers';

test.describe('Character Creation', () => {
  test('should redirect to create-character when no character exists', async ({ page }) => {
    const user = await registerApiUser();
    await uiLogin(page, user.username, user.password);

    await page.waitForURL('**/create-character');
    await expect(page.locator('text=创建角色')).toBeVisible();
    await expect(page.locator('text=踏入修仙之路，开启你的传说')).toBeVisible();
  });

  test('should create character successfully', async ({ page }) => {
    const user = await registerApiUser();
    const charName = `char${Date.now().toString(36).slice(-8)}`;

    await uiLogin(page, user.username, user.password);
    await uiCreateCharacter(page, charName);

    // Should redirect to main page (cave)
    await page.waitForURL('**/');
    expect(page.url()).not.toContain('/create-character');
    expect(page.url()).not.toContain('/login');

    // Should see the cultivation page
    await expect(page.locator('text=修炼')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=突破')).toBeVisible();
  });

  test('should show character name in top bar after creation', async ({ page }) => {
    const user = await registerApiUser();
    const charName = `char${Date.now().toString(36).slice(-8)}`;

    await uiLogin(page, user.username, user.password);
    await uiCreateCharacter(page, charName);

    // The character name should appear in the top bar
    await expect(page.getByRole('banner').getByText(charName)).toBeVisible({ timeout: 10000 });
  });

  test('should show error for empty character name', async ({ page }) => {
    const user = await registerApiUser();
    await uiLogin(page, user.username, user.password);

    await page.waitForURL('**/create-character');
    await page.click('button:has-text("踏入修仙路")');

    await expect(page.locator('text=请输入角色名')).toBeVisible();
  });

  test('should toggle gender selection', async ({ page }) => {
    const user = await registerApiUser();
    await uiLogin(page, user.username, user.password);

    await page.waitForURL('**/create-character');

    // Default is male, click female
    await page.click('button:has-text("女")');
    // Female button should have the gold border class
    const femaleBtn = page.locator('button:has-text("女")').first();
    const classAttr = await femaleBtn.getAttribute('class');
    expect(classAttr).toContain('gold');

    await page.click('button:has-text("男")');
    const maleBtn = page.locator('button:has-text("男")').first();
    const maleClass = await maleBtn.getAttribute('class');
    expect(maleClass).toContain('gold');
  });

  test('should show initial attributes on create page', async ({ page }) => {
    const user = await registerApiUser();
    await uiLogin(page, user.username, user.password);

    await page.waitForURL('**/create-character');
    await expect(page.locator('text=初始属性')).toBeVisible();
    await expect(page.locator('text=气血')).toBeVisible();
    await expect(page.locator('text=普攻')).toBeVisible();
    await expect(page.locator('text=技能')).toBeVisible();
    await expect(page.locator('text=防御')).toBeVisible();
    await expect(page.locator('text=暴击率')).toBeVisible();
    await expect(page.locator('text=闪避')).toBeVisible();
  });
});
