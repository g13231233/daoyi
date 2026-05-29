export interface ITitleEffect {
    stat: string;
    value: number;
    isPercent: boolean;
}
export interface ITitleConfig {
    id: string;
    name: string;
    description: string;
    type: 'permanent' | 'timed';
    duration?: number;
    color?: string;
    icon?: string;
    effects: ITitleEffect[];
    mutuallyExclusiveGroup?: string;
}
export declare const TITLE_COLORS: Record<string, string>;
export declare const TITLE_CONFIGS: ITitleConfig[];
export declare function getTitleConfig(id: string): ITitleConfig | undefined;
export declare function getTitleConfigsByGroup(group: string): ITitleConfig[];
export declare const TITLE_CONFIG_MAP: Record<string, ITitleConfig>;
//# sourceMappingURL=titles.d.ts.map