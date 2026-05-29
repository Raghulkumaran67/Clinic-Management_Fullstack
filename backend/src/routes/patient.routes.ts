import { Router } from 'express';
import { createPatient, getPatients, getPatientById, updatePatient } from '../controllers/patient.controller';
import { addVisit, getPatientTimeline } from '../controllers/visit.controller';
import { recordVitals, getVitals } from '../controllers/vitals.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();

// Apply auth and tenant extraction to all routes in this router
router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.post('/', catchAsync(createPatient));
router.get('/', catchAsync(getPatients));
router.get('/:id', catchAsync(getPatientById));
router.patch('/:id', catchAsync(updatePatient));

router.post('/:id/visits', catchAsync(addVisit));
router.get('/:id/timeline', catchAsync(getPatientTimeline));

// Vital signs
router.post('/:id/vitals', catchAsync(recordVitals));
router.get('/:id/vitals', catchAsync(getVitals));

export default router;
