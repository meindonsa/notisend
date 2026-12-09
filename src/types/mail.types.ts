import { z } from "zod";

const attachmentSchema = z.object({
    filename: z.string(),
    content: z.string(), // base64
    contentType: z.string().optional(),
});

// Les champs inconnus (ex. l'ancien `templateType`) sont ignorés par Zod :
// les appelants existants restent compatibles.
export const sendMailSchema = z.object({
    app: z.string().min(1),
    from: z.string().email().optional(),
    to: z.union([z.string().email(), z.array(z.string().email())]),
    subject: z.string().min(1),
    cc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
    bcc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
    attachment: z
        .union([attachmentSchema, z.array(attachmentSchema)])
        .optional(),
    text: z.string().optional(),
    value: z.string().optional(),
    link: z.url({ protocol: /^https?$/ }).optional(),
    linkLabel: z.string().min(1).max(100).optional(),
});

export type SendMailInput = z.infer<typeof sendMailSchema>;
