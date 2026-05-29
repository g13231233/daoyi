export declare class AuthService {
    private getNextUid;
    register(username: string, password: string, contact?: string): Promise<{
        token: string;
        userId: string;
        uid: number;
        role: "user" | "admin";
        hasCharacter: boolean;
    }>;
    login(username: string, password: string): Promise<{
        token: string;
        userId: string;
        uid: number;
        role: "user" | "admin";
        hasCharacter: boolean;
        characterName: string | null;
    }>;
    forgotPassword(username: string, contact: string, newPassword: string): Promise<{
        message: string;
    }>;
}
export declare const authService: AuthService;
//# sourceMappingURL=AuthService.d.ts.map