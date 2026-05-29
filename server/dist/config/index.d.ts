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
        readonly cultivationRate: 22;
    }, {
        readonly name: "金丹";
        readonly baseExp: 20000;
        readonly breakthroughRate: 0.8;
        readonly cultivationRate: 25;
    }, {
        readonly name: "元婴";
        readonly baseExp: 60000;
        readonly breakthroughRate: 0.7;
        readonly cultivationRate: 27;
    }, {
        readonly name: "化神";
        readonly baseExp: 200000;
        readonly breakthroughRate: 0.6;
        readonly cultivationRate: 30;
    }, {
        readonly name: "炼虚";
        readonly baseExp: 600000;
        readonly breakthroughRate: 0.5;
        readonly cultivationRate: 33;
    }, {
        readonly name: "合体";
        readonly baseExp: 1500000;
        readonly breakthroughRate: 0.4;
        readonly cultivationRate: 36;
    }, {
        readonly name: "大乘";
        readonly baseExp: 3000000;
        readonly breakthroughRate: 0.3;
        readonly cultivationRate: 39;
    }, {
        readonly name: "渡劫";
        readonly baseExp: 6000000;
        readonly breakthroughRate: 0.2;
        readonly cultivationRate: 42;
    }, {
        readonly name: "仙尊";
        readonly baseExp: 10000000;
        readonly breakthroughRate: 0.15;
        readonly cultivationRate: 45;
    }, {
        readonly name: "圣尊";
        readonly baseExp: 15000000;
        readonly breakthroughRate: 0.1;
        readonly cultivationRate: 48;
    }, {
        readonly name: "道尊";
        readonly baseExp: 20000000;
        readonly breakthroughRate: 0.05;
        readonly cultivationRate: 50;
    }];
};
//# sourceMappingURL=index.d.ts.map