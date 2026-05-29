# Clinic Management SaaS - Architecture & System Design (MVP)

## 9. Multi-Tenant Architecture Approach
**Approach:** Single Database, Row-Level Isolation (Discriminator Column)
For an MVP scaling to small single-doctor clinics, a shared schema with a `clinic_id` discriminator column is the most cost-effective and maintainable approach.
- **Data Isolation:** Every tenant-specific table has a `clinic_id` foreign key.
- **Security:** The `clinic_id` is embedded in the user's JWT upon login. A mandatory backend middleware extracts this ID and attaches it to the request object. 
- **ORM Implementation:** If using Prisma ORM, we implement a Prisma Extension or middleware that automatically appends `where: { clinicId: currentTenantId }` to every query, preventing accidental data leaks. Alternatively, PostgreSQL Row-Level Security (RLS) can be enforced at the database connection level by setting local variables before executing queries.

---

## 1. Database Schema (PostgreSQL)
We will use UUIDs for all primary keys to prevent enumeration attacks.

```sql
-- Clinics (Tenants)
CREATE TABLE clinics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users (Doctors & Staff)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('DOCTOR', 'STAFF')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Patients
CREATE TABLE patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    full_name VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    dob DATE,
    gender VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(clinic_id, phone) -- No duplicate phones within the same clinic
);
CREATE INDEX idx_patients_clinic_phone ON patients(clinic_id, phone);
CREATE INDEX idx_patients_clinic_name ON patients(clinic_id, full_name);

-- Visits (Timeline Events)
CREATE TABLE visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    patient_id UUID NOT NULL REFERENCES patients(id),
    doctor_id UUID NOT NULL REFERENCES users(id),
    notes TEXT NOT NULL,
    visit_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Prescriptions
CREATE TABLE prescriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    visit_id UUID NOT NULL UNIQUE REFERENCES visits(id),
    s3_file_key VARCHAR(500) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Audit Logs
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    clinic_id UUID NOT NULL REFERENCES clinics(id),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL, -- e.g., 'CREATE_PATIENT', 'UPDATE_VISIT'
    entity_type VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    details JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 2. Backend Folder Structure (Node.js & Express)
A clean, modular MVC-like architecture for Express.js with TypeScript.

```text
src/
├── app.ts                    # Express app setup and middleware wiring
├── server.ts                 # Entry point and server initialization
├── config/
│   ├── env.ts                # Environment variables validation
│   └── database.ts           # Prisma client connection
├── middlewares/
│   ├── auth.middleware.ts    # JWT token verification
│   ├── tenant.middleware.ts  # Tenant context (clinic_id) extraction
│   └── error.middleware.ts   # Global error handling
├── routes/
│   ├── auth.routes.ts
│   ├── patient.routes.ts     # API route definitions
│   └── visit.routes.ts
├── controllers/
│   ├── auth.controller.ts
│   ├── patient.controller.ts # Request/Response handling
│   └── visit.controller.ts
├── services/
│   ├── patient.service.ts    # Core business logic & database queries
│   ├── pdf.service.ts        # Prescription generation
│   └── storage.service.ts    # AWS S3 compatibility wrapper
└── utils/
    └── logger.ts             # Logging utility (e.g., Winston/Pino)
```

---

## 3. API Endpoint Design (REST)

| Method | Endpoint | Description | Role Access |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate and return JWT | Any |
| `GET` | `/api/v1/patients` | List patients (supports `?search=name_or_phone`) | DOCTOR, STAFF |
| `POST` | `/api/v1/patients` | Add a new patient | DOCTOR, STAFF |
| `GET` | `/api/v1/patients/:id` | Get patient details | DOCTOR, STAFF |
| `PUT` | `/api/v1/patients/:id` | Update patient details | DOCTOR, STAFF |
| `GET` | `/api/v1/patients/:id/timeline` | Get all visits ordered by `visit_date` DESC | DOCTOR, STAFF |
| `POST` | `/api/v1/patients/:id/visits` | Add a visit and clinical notes | DOCTOR |
| `POST` | `/api/v1/visits/:id/prescriptions`| Generate PDF prescription, upload to S3 | DOCTOR |

---

## 4. Authentication Flow

1. **Login:** User submits `{ email, password }`. Backend hashes the password using `bcrypt` and compares it.
2. **Token Generation:** Backend generates a JWT containing standard claims + custom claims: `{ sub: userId, role: "DOCTOR", clinicId: "uuid-123" }`.
3. **Storage:** Frontend stores the JWT securely (preferably in an `HttpOnly` cookie or memory state with secure local storage fallback).
4. **Requests:** Every subsequent request includes the JWT in the `Authorization: Bearer <token>` header.
5. **Tenant Scoping:** The `authMiddleware` verifies the JWT. Upon success, it extracts `clinicId` and places it into the Express `req` object (e.g., `req.tenantId = clinicId`).
6. **Data Access:** The Prisma service reads `clinicId` from the route controller and appends it to all database queries to ensure isolation.

---

## 5. Example Controller & Service Code (Express.js)

**`middlewares/tenant.middleware.ts`**
```typescript
import { Request, Response, NextFunction } from 'express';

export const tenantMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Assuming authMiddleware already decoded the JWT into req.user
  if (!req.user || !req.user.clinicId) {
    return res.status(403).json({ message: 'Tenant context missing' });
  }
  
  req.tenantId = req.user.clinicId;
  next();
};
```

**`controllers/patient.controller.ts`**
```typescript
import { Request, Response } from 'express';
import { PatientService } from '../services/patient.service';

export const createPatient = async (req: Request, res: Response) => {
  try {
    const clinicId = req.tenantId; // Injected by tenant middleware
    const userId = req.user.id;    // Injected by auth middleware
    
    const patient = await PatientService.create(clinicId, req.body, userId);
    res.status(201).json(patient);
  } catch (error) {
    if (error.message === 'Conflict') {
      res.status(409).json({ message: 'Patient with this phone exists in your clinic.' });
    } else {
      res.status(500).json({ message: 'Internal server error' });
    }
  }
};
```

**`services/patient.service.ts`**
```typescript
import prisma from '../config/database';

export class PatientService {
  static async create(clinicId: string, data: any, userId: string) {
    // 1. Check for duplicates within the SAME tenant via scoped query
    const existing = await prisma.patient.findFirst({
      where: { clinicId, phone: data.phone }
    });
    
    if (existing) throw new Error('Conflict');

    // 2. Create patient transactionally with audit log
    return prisma.$transaction(async (tx) => {
      const patient = await tx.patient.create({
        data: { ...data, clinicId }
      });

      await tx.auditLog.create({
        data: {
          clinicId,
          userId,
          action: 'CREATE_PATIENT',
          entityType: 'PATIENT',
          entityId: patient.id,
          details: { phone: patient.phone }
        }
      });

      return patient;
    });
  }
}
```

---

## 6. Prescription PDF Generation Logic
We'll use `pdfmake` for lighter server load and strict templates.

**`services/pdf.service.ts`**
```typescript
import PdfPrinter from 'pdfmake';
import { StorageService } from './storage.service';

export class PdfService {
  static async generatePrescription(visit: any, patient: any, doctor: any, clinic: any): Promise<string> {
    const printer = new PdfPrinter({
      Roboto: {
        normal: 'fonts/Roboto-Regular.ttf',
        bold: 'fonts/Roboto-Medium.ttf',
      }
    });

    const docDefinition = {
      content: [
        { text: clinic.name, style: 'header' },
        { text: `Dr. ${doctor.name}`, style: 'subheader' },
        { canvas: [{ type: 'line', x1: 0, y1: 5, x2: 515, y2: 5, lineWidth: 1 }] },
        { margin: [0, 10, 0, 10], columns: [
            { text: `Patient: ${patient.fullName}\nDOB: ${patient.dob}` },
            { text: `Date: ${new Date().toLocaleDateString()}`, alignment: 'right' }
          ]
        },
        { text: 'Rx', style: 'rxIcon', margin: [0, 20, 0, 10] },
        { text: visit.notes, margin: [0, 0, 0, 20] }, 
      ],
      styles: {
        header: { fontSize: 22, bold: true, alignment: 'center' },
        subheader: { fontSize: 14, alignment: 'center', margin: [0, 5, 0, 5] },
        rxIcon: { fontSize: 24, bold: true, italics: true }
      }
    };

    return new Promise((resolve, reject) => {
      const pdfDoc = printer.createPdfKitDocument(docDefinition);
      const chunks: Buffer[] = [];
      pdfDoc.on('data', chunk => chunks.push(chunk));
      pdfDoc.on('end', async () => {
        const result = Buffer.concat(chunks);
        // Upload to S3 compatible storage
        const fileKey = `prescriptions/${clinic.id}/${visit.id}.pdf`;
        const url = await StorageService.uploadFile(fileKey, result, 'application/pdf');
        resolve(url);
      });
      pdfDoc.on('error', reject);
      pdfDoc.end();
    });
  }
}
```

---

## 7. Frontend Page Structure (Next.js App Router)
Using Next.js App Router with Server Components for data fetching and Client Components for interaction.

```text
src/app/
├── (auth)/
│   └── login/
│       └── page.tsx           # Login form (Client Component)
├── (dashboard)/
│   ├── layout.tsx             # Validates JWT, shows Sidebar (Patients, Settings)
│   ├── patients/
│   │   ├── page.tsx           # Patient search and listing table (Server/Client combo)
│   │   └── new/
│   │       └── page.tsx       # Add patient form
│   └── patients/[id]/
│       ├── layout.tsx         # Patient context header (Name, age, base info)
│       ├── page.tsx           # Default view: Timeline of visits
│       └── visits/new/
│           └── page.tsx       # Form to add visit notes + 'Generate Rx' button
```

---

## 8. Docker Setup
Production-ready `docker-compose.yml`. We include Postgres, an S3-compatible MinIO container for storage, the Express backend, and Next.js frontend.

**`docker-compose.yml`**
```yaml
version: '3.8'

services:
  db:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: clinic_admin
      POSTGRES_PASSWORD: securepassword
      POSTGRES_DB: clinic_saas
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  minio:
    image: minio/minio
    environment:
      MINIO_ROOT_USER: admin
      MINIO_ROOT_PASSWORD: password
    command: server /data --console-address ":9001"
    ports:
      - "9000:9000"
      - "9001:9001"
    volumes:
      - minio_data:/data

  backend:
    build: 
      context: ./backend
      dockerfile: Dockerfile
    environment:
      DATABASE_URL: postgresql://clinic_admin:securepassword@db:5432/clinic_saas
      PORT: 3000
      JWT_SECRET: super_secret_jwt_key
      S3_ENDPOINT: http://minio:9000
      S3_ACCESS_KEY: admin
      S3_SECRET_KEY: password
      S3_BUCKET: clinic-files
    ports:
      - "3000:3000"
    depends_on:
      - db
      - minio

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    environment:
      NEXT_PUBLIC_API_URL: http://backend:3000/api/v1
    ports:
      - "3001:3000"
    depends_on:
      - backend

volumes:
  postgres_data:
  minio_data:
```

**Backend `Dockerfile` snippet:**
```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
CMD ["node", "dist/server.js"]
```
