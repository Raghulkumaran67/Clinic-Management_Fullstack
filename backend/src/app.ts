import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/error.middleware';
import authRoutes from './routes/auth.routes';
import patientRoutes from './routes/patient.routes';
import prescriptionRoutes from './routes/prescription.routes';
import appointmentRoutes from './routes/appointment.routes';
import staffRoutes from './routes/staff.routes';
import dashboardRoutes from './routes/dashboard.routes';
import followupRoutes from './routes/followup.routes';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

// Setup a basic health check
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'OK' });
});

// App routing
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/patients', patientRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/follow-ups', followupRoutes);
app.use('/api/v1', prescriptionRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/staff', staffRoutes);

// Global Error Handler
app.use(errorHandler);

export default app;
