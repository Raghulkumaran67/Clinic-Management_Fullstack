import { Router } from 'express';
import { login } from '../controllers/auth.controller';
import { catchAsync } from '../utils/catchAsync';

const router = Router();

router.post('/login', catchAsync(login));

export default router;
