import { z } from 'zod';

export const ExtractionFieldSchema = z.object({
  value: z.string(),
  confidence: z.number().min(0).max(1),
  source: z.enum(['ocr', 'qr', 'user-correction', 'merchant-request']),
});
export type ExtractionField = z.infer<typeof ExtractionFieldSchema>;

export const InvoiceExtractionSchema = z.object({
  captureId: z.string().min(1),
  documentType: z.string().min(1),
  fields: z.record(ExtractionFieldSchema),
  qrRequestId: z.string().optional(),
  unresolvedFields: z.array(z.string()),
  requiresHumanReview: z.boolean(),
});
export type InvoiceExtraction = z.infer<typeof InvoiceExtractionSchema>;
