import { Router } from 'express';
import { createFollowUp, getFollowUps, updateFollowUpStatus } from '../controllers/followup.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();
router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.get('/', catchAsync(getFollowUps));
router.post('/', catchAsync(createFollowUp));
router.patch('/:id/status', catchAsync(updateFollowUpStatus));

export default router;
