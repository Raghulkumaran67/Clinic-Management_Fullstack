import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboard.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();
router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.get('/', catchAsync(getDashboardStats));

export default router;
