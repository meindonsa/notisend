import { z } from "zod";

const attachmentSchema = z.object({
    filename: z.string(),
    content: z.string(), // base64
    contentType: z.string().optional(),
});

export const sendMailSchema = z
    .object({
        app: z.string().min(1),
        from: z.string().email().optional(),
        to: z.union([z.string().email(), z.array(z.string().email())]),
        subject: z.string().min(1),
        cc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
        bcc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
        attachment: z
            .union([attachmentSchema, z.array(attachmentSchema)])
            .optional(),
        html: z.string().min(1).optional(),
        text: z.string().min(1).optional(),
    })
    .refine((data) => data.html !== undefined || data.text !== undefined, {
        message: "Au moins un des champs `html` ou `text` est requis",
    });

export type SendMailInput = z.infer<typeof sendMailSchema>;
