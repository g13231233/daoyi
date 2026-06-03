export declare const config: {
    port: number;
    nodeEnv: string;
    mongodbUri: string;
    redisUrl: string;
    jwtSecret: string;
    jwtExpiresIn: string;
    corsOrigin: string;
    isDev: boolean;
    cdnBaseUrl: string;
    game: {
        maxStamina: number;
        staminaCost: number;
        staminaPillLimit: number;
        staminaPillRecovery: number;
        bagInitialCapacity: number;
        bagMaxCapacity: number;
        maxTeamSize: number;
        caveBaseExp: number;
        caveOnlineRate: number;
        caveOfflineRate: number;
        hpRecoverPerSecond: number;
        dailyResetHour: number;
        treasureRefreshMinutes: number;
        treasureDailyLimit: number;
        treasureCostStamina: number;
        arenaDailyLimit: number;
        arenaExpLoss: number;
        arenaTopBonus: number;
        arenaBottomBonus: number;
        breakthroughBaseFailRate: number;
        breakthroughPillRate: number;
        breakthroughFailBonus: number;
        maxBreakthroughRate: number;
    };
    realms: readonly [{
        readonly name: "练气";
        readonly baseExp: 2000;
        readonly breakthroughRate: 1;
        readonly cultivationRate: 20;
    }, {
        readonly name: "筑基";
        readonly baseExp: 5000;
        readonly breakthroughRate: 0.9;
        readonly cultivationRate: 28;
    }, {
        readonly name: "金丹";
        readonly baseExp: 20000;
        readonly breakthroughRate: 0.8;
        readonly cultivationRate: 40;
    }, {
        readonly name: "元婴";
        readonly baseExp: 60000;
        readonly breakthroughRate: 0.7;
        readonly cultivationRate: 55;
    }, {
        readonly name: "化神";
        readonly baseExp: 200000;
        readonly breakthroughRate: 0.6;
        readonly cultivationRate: 75;
    }, {
        readonly name: "炼虚";
        readonly baseExp: 600000;
        readonly breakthroughRate: 0.5;
        readonly cultivationRate: 100;
    }, {
        readonly name: "合体";
        readonly baseExp: 1000000;
        readonly breakthroughRate: 0.4;
        readonly cultivationRate: 135;
    }, {
        readonly name: "大乘";
        readonly baseExp: 2000000;
        readonly breakthroughRate: 0.3;
        readonly cultivationRate: 180;
    }, {
        readonly name: "渡劫";
        readonly baseExp: 3500000;
        readonly breakthroughRate: 0.3;
        readonly cultivationRate: 240;
    }, {
        readonly name: "仙尊";
        readonly baseExp: 5000000;
        readonly breakthroughRate: 0.25;
        readonly cultivationRate: 320;
    }, {
        readonly name: "圣尊";
        readonly baseExp: 7500000;
        readonly breakthroughRate: 0.2;
        readonly cultivationRate: 420;
    }, {
        readonly name: "道尊";
        readonly baseExp: 12000000;
        readonly breakthroughRate: 0.15;
        readonly cultivationRate: 550;
    }];
};
//# sourceMappingURL=index.d.ts.map