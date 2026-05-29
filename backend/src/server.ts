import 'dotenv/config';
import app from './app';
import prisma from './config/database';
import { StorageService } from './services/storage.service';

const PORT = process.env.PORT || 3000;

async function bootstrap() {
    try {
        await prisma.$connect();
        console.log('📦 Connected to the database');

        await StorageService.initBucket();

        app.listen(PORT, () => {
            console.log(`🚀 Server is running on port ${PORT}`);
        });
    } catch (err) {
        console.error('❌ Error starting server:', err);
        process.exit(1);
    }
}

bootstrap();
