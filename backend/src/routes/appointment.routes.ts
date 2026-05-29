import { Router } from 'express';
import { getAppointments, createAppointment, updateAppointmentStatus, cancelAppointment } from '../controllers/appointment.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { tenantMiddleware } from '../middlewares/tenant.middleware';
import { catchAsync } from '../utils/catchAsync';

const router = Router();
router.use(catchAsync(authMiddleware), catchAsync(tenantMiddleware));

router.get('/', catchAsync(getAppointments));
router.post('/', catchAsync(createAppointment));
router.patch('/:id/status', catchAsync(updateAppointmentStatus));
router.delete('/:id', catchAsync(cancelAppointment));

export default router;
