import { Page, APIRequestContext } from '@playwright/test';

const API_URL = 'http://localhost:3000/api';

export interface TestUser {
  username: string;
  password: string;
  token?: string;
  userId?: string;
  characterName?: string;
}

/**
 * Generate a unique test user (API-based, no character)
 */
export async function registerApiUser(): Promise<TestUser> {
  const { request: req } = await import('playwright');
  const ctx = await req.newContext();
  const shortId = Date.now().toString(36).slice(-6);
  const username = `t${shortId}${Math.random().toString(36).slice(2, 5)}`;
  const password = 'test123456';

  const regRes = await ctx.post(`${API_URL}/auth/register`, {
    data: { username, password },
  });
  const regBody = await regRes.json();
  if (regBody.code !== 0) {
    throw new Error(`Register failed: ${JSON.stringify(regBody)}`);
  }

  return {
    username,
    password,
    token: regBody.data.token,
    userId: regBody.data.userId,
  };
}

/**
 * Register + create character via API
 */
export async function setupFullUser(): Promise<TestUser> {
  const user = await registerApiUser();

  const { request: req } = await import('playwright');
  const ctx = await req.newContext();
  const headers = { Authorization: `Bearer ${user.token!}` };

  const charName = `char${Date.now().toString(36).slice(-8)}`;

  const createRes = await ctx.post(`${API_URL}/character/create`, {
    headers,
    data: { name: charName, gender: 'male' },
  });
  const createBody = await createRes.json();
  if (createBody.code !== 0) {
    // If character already exists, that's OK
    if (!createBody.message?.includes('已有角色')) {
      throw new Error(`Character creation failed: ${JSON.stringify(createBody)}`);
    }
  }

  user.characterName = charName;
  return user;
}

/**
 * Log in via UI
 */
export async function uiLogin(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.waitForSelector('input[placeholder="请输入用户名"]', { timeout: 10000 });
  await page.fill('input[placeholder="请输入用户名"]', username);
  await page.fill('input[placeholder="请输入密码"]', password);
  await page.click('button:has-text("进入修仙")');
  await page.waitForLoadState('networkidle');
}

/**
 * Create character via UI (must be on create-character page)
 */
export async function uiCreateCharacter(page: Page, name: string) {
  await page.waitForSelector('input[placeholder="2-8个中文 或 4-16位字母"]', { timeout: 10000 });
  await page.fill('input[placeholder="2-8个中文 或 4-16位字母"]', name);
  await page.click('button:has-text("踏入修仙路")');
  await page.waitForLoadState('networkidle');
}
