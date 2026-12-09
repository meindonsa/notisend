// Gabarit unique des emails : une carte sobre (titre, paragraphes, code mis en avant,
// bouton d'action, pied de page), inspirée des emails de notification transactionnels.
// Tout le contenu fourni par les applications appelantes est échappé.

export interface EmailContent {
    /** Nom affiché de l'application expéditrice (en-tête et pied de page). */
    appName: string;
    subject: string;
    /** Paragraphes séparés par une ligne vide ; un simple retour à la ligne est conservé. */
    text?: string;
    /** Valeur mise en avant, par exemple un code à usage unique. */
    value?: string;
    link?: string;
    linkLabel?: string;
}

export interface RenderedEmail {
    html: string;
    text: string;
}

const DEFAULT_LINK_LABEL = "Ouvrir le lien";

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function toParagraphs(text: string): string[] {
    return text
        .replace(/\r\n/g, "\n")
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0);
}

const FONT =
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function renderHtml(content: EmailContent): string {
    const appName = escapeHtml(content.appName);
    const subject = escapeHtml(content.subject);

    const paragraphs = content.text
        ? toParagraphs(content.text)
              .map(
                  (p) =>
                      `<p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#1f2328;">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`,
              )
              .join("\n")
        : "";

    const value = content.value
        ? `<div style="margin:0 0 16px;padding:16px;background:#f6f8fa;border:1px solid #d1d9e0;border-radius:6px;text-align:center;font-family:SFMono-Regular,Consolas,'Liberation Mono',Menlo,monospace;font-size:24px;font-weight:600;letter-spacing:4px;color:#1f2328;">${escapeHtml(content.value)}</div>`
        : "";

    const button = content.link
        ? `<p style="margin:8px 0 16px;"><a href="${escapeHtml(content.link)}" style="display:inline-block;padding:10px 20px;background:#1f883d;border-radius:6px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(content.linkLabel ?? DEFAULT_LINK_LABEL)}</a></p>
<p style="margin:0 0 16px;font-size:12px;line-height:1.5;color:#59636e;">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><a href="${escapeHtml(content.link)}" style="color:#0969da;word-break:break-all;">${escapeHtml(content.link)}</a></p>`
        : "";

    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#f6f8fa;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f8fa;font-family:${FONT};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:544px;">
<tr><td style="padding:0 0 16px;font-size:16px;font-weight:600;color:#1f2328;">${appName}</td></tr>
<tr><td style="padding:24px;background:#ffffff;border:1px solid #d1d9e0;border-radius:6px;">
<h1 style="margin:0 0 16px;font-size:20px;font-weight:600;line-height:1.25;color:#1f2328;">${subject}</h1>
${paragraphs}
${value}
${button}
</td></tr>
<tr><td style="padding:16px 8px 0;font-size:12px;line-height:1.5;color:#59636e;text-align:center;">
Cet email a été envoyé automatiquement par ${appName}. Merci de ne pas y répondre.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(content: EmailContent): string {
    const parts: string[] = [content.subject];
    if (content.text) parts.push(...toParagraphs(content.text));
    if (content.value) parts.push(content.value);
    if (content.link) {
        parts.push(`${content.linkLabel ?? DEFAULT_LINK_LABEL} : ${content.link}`);
    }
    parts.push(
        "--",
        `Cet email a été envoyé automatiquement par ${content.appName}. Merci de ne pas y répondre.`,
    );
    return parts.join("\n\n");
}

export function renderEmail(content: EmailContent): RenderedEmail {
    return { html: renderHtml(content), text: renderText(content) };
}
