import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';
import { PdfService } from '../services/pdf.service';

export const generatePrescription = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const visitId = req.params.visitId;

    const visit = await prisma.visit.findFirst({
        where: { id: visitId, clinicId },
        include: { patient: true, doctor: true, clinic: true }
    });

    if (!visit) {
        return res.status(404).json({ message: 'Visit not found' });
    }

    const existingDoc = await prisma.prescription.findUnique({
        where: { visitId }
    });

    if (existingDoc) {
        const url = `${process.env.S3_ENDPOINT}/${process.env.S3_BUCKET || 'clinic-files'}/${existingDoc.s3FileKey}`;
        return res.json({ url });
    }

    try {
        const url = await PdfService.generatePrescription(visit, visit.patient, visit.doctor, visit.clinic);

        // Save record to DB
        const fileKey = `prescriptions/${clinicId}/${visitId}.pdf`;
        await prisma.prescription.create({
            data: {
                clinicId,
                visitId,
                s3FileKey: fileKey
            }
        });

        res.json({ url });
    } catch (error: any) {
        console.error('PDF Generation Error:', error);
        res.status(500).json({ message: 'Failed to generate PDF prescription' });
    }
};
