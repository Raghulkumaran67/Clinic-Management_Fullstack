import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';
import bcrypt from 'bcryptjs';

// GET /api/v1/staff - list all users in the clinic
export const getStaff = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;

    const staff = await prisma.user.findMany({
        where: { clinicId },
        select: { id: true, name: true, email: true, role: true, createdAt: true }
    });

    res.json(staff);
};

// POST /api/v1/staff - invite/create a new staff member
export const createStaff = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { name, email, password, role } = req.body;

    // Only doctors can manage staff
    if (req.user!.role !== 'DOCTOR') {
        return res.status(403).json({ message: 'Only doctors can manage staff' });
    }

    if (!email || !password || !role) {
        return res.status(400).json({ message: 'Email, password, and role are required' });
    }

    const validRoles = ['DOCTOR', 'STAFF'];
    if (!validRoles.includes(role)) {
        return res.status(400).json({ message: `Role must be one of: ${validRoles.join(', ')}` });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        return res.status(409).json({ message: 'A user with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
        data: { clinicId, name: name || '', email, passwordHash, role },
        select: { id: true, name: true, email: true, role: true, createdAt: true }
    });

    await prisma.auditLog.create({
        data: {
            clinicId,
            userId: req.user!.id,
            action: 'CREATE_STAFF',
            entityType: 'USER',
            entityId: user.id,
            details: JSON.stringify({ email: user.email, role: user.role })
        }
    });

    res.status(201).json(user);
};

// DELETE /api/v1/staff/:id
export const removeStaff = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const { id } = req.params;

    if (req.user!.role !== 'DOCTOR') {
        return res.status(403).json({ message: 'Only doctors can manage staff' });
    }

    if (id === req.user!.id) {
        return res.status(400).json({ message: 'You cannot remove yourself' });
    }

    const user = await prisma.user.findFirst({ where: { id, clinicId } });
    if (!user) return res.status(404).json({ message: 'Staff member not found' });

    await prisma.user.delete({ where: { id } });

    res.json({ message: 'Staff member removed' });
};
