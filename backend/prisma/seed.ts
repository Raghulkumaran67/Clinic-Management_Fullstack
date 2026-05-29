import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import process from 'process';

const prisma = new PrismaClient();

async function main() {
    const passwordHash = await bcrypt.hash('password123', 10);

    const clinic = await prisma.clinic.create({
        data: {
            name: 'Default Demo Clinic',
            users: {
                create: {
                    email: 'admin@clinic.com',
                    passwordHash,
                    role: 'DOCTOR'
                }
            }
        }
    });

    console.log('✅ Seeded Default Clinic and Admin User. Clinic ID:', clinic.id);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
