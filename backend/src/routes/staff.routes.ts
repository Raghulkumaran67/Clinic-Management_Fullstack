import { Router } from 'express';
import { getStaff, createStaff, removeStaff } from '../controllers/staff.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();
router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.get('/', catchAsync(getStaff));
router.post('/', catchAsync(createStaff));
router.delete('/:id', catchAsync(removeStaff));

export default router;
