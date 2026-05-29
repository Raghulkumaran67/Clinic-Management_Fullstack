import { Response, NextFunction } from 'express';
import { AuthRequest } from '../types/request';

export const tenantMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !req.user.clinicId) {
        return res.status(403).json({ message: 'Tenant context is missing from token' });
    }

    req.tenantId = req.user.clinicId;
    next();
};
