import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

export const createPatient = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;

    const { fullName, phone, dob, gender } = req.body;

    const existing = await prisma.patient.findFirst({
        where: { clinicId, phone }
    });

    if (existing) {
        return res.status(409).json({ message: 'Patient with this phone exists in your clinic.' });
    }

    const patient = await prisma.patient.create({
        data: {
            clinicId,
            fullName,
            phone,
            dob: dob ? new Date(dob) : null,
            gender
        }
    });

    // Create audit log
    await prisma.auditLog.create({
        data: {
            clinicId,
            userId: req.user!.id,
            action: 'CREATE_PATIENT',
            entityType: 'PATIENT',
            entityId: patient.id,
            details: JSON.stringify({ phone: patient.phone })
        }
    });

    res.status(201).json(patient);
};

export const getPatients = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const search = req.query.search as string;

    const patients = await prisma.patient.findMany({
        where: {
            clinicId,
            ...(search ? {
                OR: [
                    { fullName: { contains: search, mode: 'insensitive' } },
                    { phone: { contains: search } }
                ]
            } : {})
        },
        orderBy: { createdAt: 'desc' },
        take: 50
    });

    res.json(patients);
};

export const getPatientById = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const patient = await prisma.patient.findFirst({
        where: { id: req.params.id, clinicId }
    });

    if (!patient) return res.status(404).json({ message: 'Patient not found' });
    res.json(patient);
};

export const updatePatient = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { id } = req.params;

    const patient = await prisma.patient.findFirst({ where: { id, clinicId } });
    if (!patient) return res.status(404).json({ message: 'Patient not found' });

    const { fullName, phone, dob, gender, allergies, medicalHistory, bloodGroup, chronicConditions, surgicalHistory, emergencyContact } = req.body;

    const updated = await prisma.patient.update({
        where: { id },
        data: {
            ...(fullName !== undefined && { fullName }),
            ...(phone !== undefined && { phone }),
            ...(dob !== undefined && { dob: dob ? new Date(dob) : null }),
            ...(gender !== undefined && { gender }),
            ...(allergies !== undefined && { allergies }),
            ...(medicalHistory !== undefined && { medicalHistory }),
            ...(bloodGroup !== undefined && { bloodGroup }),
            ...(chronicConditions !== undefined && { chronicConditions }),
            ...(surgicalHistory !== undefined && { surgicalHistory }),
            ...(emergencyContact !== undefined && { emergencyContact }),
        }
    });

    await prisma.auditLog.create({
        data: {
            clinicId,
            userId: req.user!.id,
            action: 'UPDATE_PATIENT',
            entityType: 'PATIENT',
            entityId: id,
            details: JSON.stringify({ fields: Object.keys(req.body) })
        }
    });

    res.json(updated);
};
