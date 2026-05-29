import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

// GET /api/v1/appointments?date=YYYY-MM-DD
export const getAppointments = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const date = req.query.date as string; // YYYY-MM-DD

    const where: any = { clinicId };
    if (date) where.date = date;

    const appointments = await prisma.appointment.findMany({
        where,
        orderBy: [{ date: 'asc' }, { timeSlot: 'asc' }],
        include: {
            patient: { select: { id: true, fullName: true, phone: true } },
            doctor: { select: { id: true, email: true, name: true } }
        }
    });

    res.json(appointments);
};

// POST /api/v1/appointments
export const createAppointment = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const doctorId = req.user!.id;
    const { patientId, date, timeSlot, notes } = req.body;

    if (!patientId || !date || !timeSlot) {
        return res.status(400).json({ message: 'patientId, date, and timeSlot are required' });
    }

    // Check for slot conflict
    const conflict = await prisma.appointment.findFirst({
        where: { clinicId, date, timeSlot, status: { not: 'CANCELLED' } }
    });
    if (conflict) {
        return res.status(409).json({ message: `Time slot ${timeSlot} on ${date} is already booked` });
    }

    const appointment = await prisma.appointment.create({
        data: { clinicId, patientId, doctorId, date, timeSlot, notes: notes || null },
        include: {
            patient: { select: { id: true, fullName: true, phone: true } }
        }
    });

    res.status(201).json(appointment);
};

// PATCH /api/v1/appointments/:id/status
export const updateAppointmentStatus = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: `Status must be one of: ${validStatuses.join(', ')}` });
    }

    const appointment = await prisma.appointment.findFirst({ where: { id, clinicId } });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const updated = await prisma.appointment.update({
        where: { id },
        data: { status }
    });

    res.json(updated);
};

// DELETE /api/v1/appointments/:id
export const cancelAppointment = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { id } = req.params;

    const appointment = await prisma.appointment.findFirst({ where: { id, clinicId } });
    if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

    const updated = await prisma.appointment.update({
        where: { id },
        data: { status: 'CANCELLED' }
    });

    res.json(updated);
};
