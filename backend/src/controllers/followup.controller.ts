import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

// POST /api/v1/follow-ups
export const createFollowUp = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { patientId, visitId, dueDate, reason } = req.body;

    if (!patientId || !dueDate || !reason) {
        return res.status(400).json({ message: 'patientId, dueDate, and reason are required' });
    }

    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId } });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const followUp = await prisma.followUp.create({
        data: { clinicId, patientId, visitId: visitId || null, dueDate, reason },
        include: { patient: { select: { fullName: true, phone: true } } }
    });

    res.status(201).json(followUp);
};

// GET /api/v1/follow-ups?status=PENDING
export const getFollowUps = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const status = req.query.status as string;

    const where: any = { clinicId };
    if (status) where.status = status;

    const followUps = await prisma.followUp.findMany({
        where,
        orderBy: { dueDate: 'asc' },
        include: { patient: { select: { id: true, fullName: true, phone: true } } }
    });

    res.json(followUps);
};

// PATCH /api/v1/follow-ups/:id/status
export const updateFollowUpStatus = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { id } = req.params;
    const { status } = req.body;

    const validStatuses = ['PENDING', 'COMPLETED', 'MISSED'];
    if (!validStatuses.includes(status)) {
        return res.status(400).json({ message: `Status must be one of: ${validStatuses.join(', ')}` });
    }

    const followUp = await prisma.followUp.findFirst({ where: { id, clinicId } });
    if (!followUp) return res.status(404).json({ message: 'Follow-up not found' });

    const updated = await prisma.followUp.update({ where: { id }, data: { status } });
    res.json(updated);
};
