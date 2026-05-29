import { Response } from 'express';
import { AuthRequest } from '../types/request';
import prisma from '../config/database';

// GET /api/v1/dashboard
export const getDashboardStats = async (req: AuthRequest, res: Response) => {
    const clinicId = req.tenantId!;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD

    // Run all queries in parallel
    const [
        totalPatients,
        totalVisits,
        todayAppointments,
        scheduledToday,
        completedToday,
        pendingFollowUps,
        recentVisits,
        upcomingFollowUps
    ] = await Promise.all([
        // Total patients
        prisma.patient.count({ where: { clinicId } }),
        // Total visits
        prisma.visit.count({ where: { clinicId } }),
        // Today's appointments
        prisma.appointment.count({ where: { clinicId, date: today } }),
        // Scheduled today (not completed/cancelled)
        prisma.appointment.count({ where: { clinicId, date: today, status: 'SCHEDULED' } }),
        // Completed today
        prisma.appointment.count({ where: { clinicId, date: today, status: 'COMPLETED' } }),
        // Pending follow-ups
        prisma.followUp.count({ where: { clinicId, status: 'PENDING' } }),
        // Recent 5 visits
        prisma.visit.findMany({
            where: { clinicId },
            orderBy: { visitDate: 'desc' },
            take: 5,
            include: {
                patient: { select: { fullName: true, phone: true } },
                doctor: { select: { name: true, email: true } }
            }
        }),
        // Upcoming follow-ups (next 7 days)
        prisma.followUp.findMany({
            where: {
                clinicId,
                status: 'PENDING',
                dueDate: { gte: today }
            },
            orderBy: { dueDate: 'asc' },
            take: 10,
            include: {
                patient: { select: { fullName: true, phone: true } }
            }
        })
    ]);

    // Visits per day for the last 7 days
    const last7Days: string[] = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        last7Days.push(d.toISOString().split('T')[0]);
    }

    const visitsByDay = await Promise.all(
        last7Days.map(async (day) => {
            const startOfDay = new Date(day + 'T00:00:00.000Z');
            const endOfDay = new Date(day + 'T23:59:59.999Z');
            const count = await prisma.visit.count({
                where: { clinicId, visitDate: { gte: startOfDay, lte: endOfDay } }
            });
            return { date: day, count };
        })
    );

    res.json({
        stats: {
            totalPatients,
            totalVisits,
            todayAppointments,
            scheduledToday,
            completedToday,
            pendingFollowUps
        },
        visitsByDay,
        recentVisits,
        upcomingFollowUps
    });
};
