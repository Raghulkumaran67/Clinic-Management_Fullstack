import { Router } from 'express';
import { generatePrescription } from '../controllers/prescription.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();

router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.post('/visits/:visitId/prescriptions', catchAsync(generatePrescription));

export default router;
