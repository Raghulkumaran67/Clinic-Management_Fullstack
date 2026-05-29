import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

export const addVisit = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const doctorId = req.user!.id;
    const patientId = req.params.id;
    const { notes, prescriptionItems } = req.body;

    if (!notes) return res.status(400).json({ message: 'Visit notes are required' });

    // Verify patient exists in this clinic
    const patient = await prisma.patient.findFirst({
        where: { id: patientId, clinicId }
    });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    // Create visit with optional prescription items in a transaction
    const visit = await prisma.$transaction(async (tx) => {
        const v = await tx.visit.create({
            data: {
                clinicId,
                patientId,
                doctorId,
                notes
            }
        });

        // If structured prescription items are provided, create them
        if (prescriptionItems && Array.isArray(prescriptionItems) && prescriptionItems.length > 0) {
            await tx.prescriptionItem.createMany({
                data: prescriptionItems.map((item: any) => ({
                    visitId: v.id,
                    medicineName: item.medicineName,
                    dosage: item.dosage || '',
                    frequency: item.frequency || '',
                    duration: item.duration || '',
                    instructions: item.instructions || null
                }))
            });
        }

        return v;
    });

    // Fetch back with prescription items included
    const result = await prisma.visit.findUnique({
        where: { id: visit.id },
        include: { prescriptionItems: true }
    });

    res.status(201).json(result);
};

export const getPatientTimeline = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const patientId = req.params.id;

    const visits = await prisma.visit.findMany({
        where: { clinicId, patientId },
        orderBy: { visitDate: 'desc' },
        include: {
            doctor: { select: { id: true, email: true, name: true, role: true } },
            prescription: true,
            prescriptionItems: true
        }
    });

    res.json(visits);
};
