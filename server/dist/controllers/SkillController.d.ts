import { Request, Response, NextFunction } from 'express';
/** Generate a description string with actual numerical values for a skill at a given rarity */
export declare function generateSkillDescription(skillName: string, rarity: string, config: any): string;
export declare class SkillController {
    list(req: Request, res: Response, next: NextFunction): Promise<void>;
    equip(req: Request, res: Response, next: NextFunction): Promise<void>;
    unequip(req: Request, res: Response, next: NextFunction): Promise<void>;
    /** 将角色的当前 equippedSkills 自动保存到当前方案 */
    private saveCurrentScheme;
    unequipAll(req: Request, res: Response, next: NextFunction): Promise<void>;
    decompose(req: Request, res: Response, next: NextFunction): Promise<Response<any, Record<string, any>> | undefined>;
    getSchemes(req: Request, res: Response, next: NextFunction): Promise<void>;
    saveScheme(req: Request, res: Response, next: NextFunction): Promise<void>;
    switchScheme(req: Request, res: Response, next: NextFunction): Promise<void>;
}
export declare const skillController: SkillController;
//# sourceMappingURL=SkillController.d.ts.map