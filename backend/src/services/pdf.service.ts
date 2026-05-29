import PdfPrinter from 'pdfmake';
import { StorageService } from './storage.service';

export class PdfService {
    static async generatePrescription(visit: any, patient: any, doctor: any, clinic: any): Promise<string> {
        // Basic font definition using standard fonts built into pdfmake/pdfkit for node
        const fonts = {
            Helvetica: {
                normal: 'Helvetica',
                bold: 'Helvetica-Bold',
                italics: 'Helvetica-Oblique',
                bolditalics: 'Helvetica-BoldOblique'
            }
        };

        const printer = new PdfPrinter(fonts);

        const docDefinition = {
            defaultStyle: { font: 'Helvetica' },
            content: [
                { text: clinic.name, style: 'header' },
                { text: `Dr. ${doctor.name || doctor.email}`, style: 'subheader' },
                { canvas: [{ type: 'line' as const, x1: 0, y1: 5, x2: 515, y2: 5, lineWidth: 1 }] },
                {
                    margin: [0, 10, 0, 10] as any, columns: [
                        { text: `Patient: ${patient.fullName}\nPhone: ${patient.phone}\n${patient.dob ? 'DOB: ' + new Date(patient.dob).toLocaleDateString() : ''}` },
                        { text: `Date: ${new Date(visit.visitDate).toLocaleDateString()}`, alignment: 'right' as any }
                    ]
                },
                { text: 'Rx', style: 'rxIcon', margin: [0, 20, 0, 10] as any },
                { text: 'Clinical Notes', style: 'section', margin: [0, 0, 0, 5] as any },
                { text: visit.notes, margin: [0, 0, 0, 20] as any },
                ...(visit.prescriptionItems && visit.prescriptionItems.length > 0 ? [
                    { text: 'Prescription', style: 'section', margin: [0, 0, 0, 5] as any },
                    {
                        table: {
                            headerRows: 1,
                            widths: ['*', 'auto', 'auto', 'auto', '*'],
                            body: [
                                [
                                    { text: 'Medicine', style: 'tableHeader' },
                                    { text: 'Dosage', style: 'tableHeader' },
                                    { text: 'Frequency', style: 'tableHeader' },
                                    { text: 'Duration', style: 'tableHeader' },
                                    { text: 'Instructions', style: 'tableHeader' }
                                ],
                                ...visit.prescriptionItems.map((item: any) => [
                                    item.medicineName, item.dosage, item.frequency, item.duration, item.instructions || ''
                                ])
                            ]
                        }
                    }
                ] : [])
            ],
            styles: {
                header: { fontSize: 22, bold: true, alignment: 'center' as any },
                subheader: { fontSize: 14, alignment: 'center' as any, margin: [0, 5, 0, 5] as any },
                rxIcon: { fontSize: 24, bold: true, italics: true },
                section: { fontSize: 12, bold: true, color: '#555555' },
                tableHeader: { bold: true, fillColor: '#eeeeee' }
            }
        };

        return new Promise((resolve, reject) => {
            try {
                const pdfDoc = printer.createPdfKitDocument(docDefinition);
                const chunks: Buffer[] = [];
                pdfDoc.on('data', chunk => chunks.push(chunk));
                pdfDoc.on('end', async () => {
                    const result = Buffer.concat(chunks);
                    const fileKey = `prescriptions/${clinic.id}/${visit.id}.pdf`;

                    try {
                        const url = await StorageService.uploadPdf(fileKey, result);
                        resolve(url);
                    } catch (err) {
                        reject(err);
                    }
                });
                pdfDoc.on('error', reject);
                pdfDoc.end();
            } catch (err) {
                reject(err);
            }
        });
    }
}
