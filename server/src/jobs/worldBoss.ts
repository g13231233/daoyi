import { worldBossService } from '../services/WorldBossService';

export function initWorldBoss() {
  // Initialize the world boss schedule
  // The service handles all timing internally
  worldBossService.initScheduler();
  console.log('[WorldBoss] Scheduler initialized');
}
