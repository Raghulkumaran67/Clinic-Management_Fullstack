import * as Minio from 'minio';

const endpointUrl = new URL(process.env.S3_ENDPOINT || 'http://localhost:9000');
const minioClient = new Minio.Client({
    endPoint: endpointUrl.hostname,
    port: parseInt(endpointUrl.port || '9000'),
    useSSL: endpointUrl.protocol === 'https:',
    accessKey: process.env.S3_ACCESS_KEY || 'admin',
    secretKey: process.env.S3_SECRET_KEY || 'password'
});

const bucketName = process.env.S3_BUCKET || 'clinic-files';

export class StorageService {
    static async initBucket() {
        try {
            const exists = await minioClient.bucketExists(bucketName).catch(() => false);
            if (!exists) {
                await minioClient.makeBucket(bucketName, 'us-east-1');
                // Make bucket public for public PDF viewing in MVP
                const policy = {
                    Version: '2012-10-17',
                    Statement: [
                        {
                            Action: ['s3:GetObject'],
                            Effect: 'Allow',
                            Principal: '*',
                            Resource: [`arn:aws:s3:::${bucketName}/*`]
                        }
                    ]
                };
                await minioClient.setBucketPolicy(bucketName, JSON.stringify(policy));
                console.log(`📦 S3 Bucket '${bucketName}' initialized`);
            }
        } catch (error) {
            console.error('Failed to initialize S3 bucket:', error);
        }
    }

    static async uploadPdf(fileKey: string, buffer: Buffer): Promise<string> {
        await minioClient.putObject(bucketName, fileKey, buffer, buffer.length, {
            'Content-Type': 'application/pdf'
        });

        // Return relative or public URL
        return `${process.env.S3_ENDPOINT}/${bucketName}/${fileKey}`;
    }
}
