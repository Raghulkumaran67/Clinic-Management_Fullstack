import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

// POST /api/v1/patients/:id/vitals
export const recordVitals = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const patientId = req.params.id;
    const { bpSystolic, bpDiastolic, temperature, weight, pulse, spo2, visitId } = req.body;

    // Validate patient belongs to clinic
    const patient = await prisma.patient.findFirst({ where: { id: patientId, clinicId } });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const vital = await prisma.vitalSign.create({
        data: { clinicId, patientId, visitId: visitId || null, bpSystolic, bpDiastolic, temperature, weight, pulse, spo2 }
    });

    res.status(201).json(vital);
};

// GET /api/v1/patients/:id/vitals
export const getVitals = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const patientId = req.params.id;

    const vitals = await prisma.vitalSign.findMany({
        where: { clinicId, patientId },
        orderBy: { recordedAt: 'desc' },
        take: 50
    });

    res.json(vitals);
};
