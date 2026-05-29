export interface JwtPayload {
    userId: string;
    username: string;
    role: 'user' | 'admin';
}
export declare function signToken(payload: JwtPayload): string;
export declare function verifyToken(token: string): JwtPayload;
//# sourceMappingURL=jwt.d.ts.map