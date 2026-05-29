import { Request } from 'express';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        clinicId: string;
        role: string;
    };
    tenantId?: string;
}
