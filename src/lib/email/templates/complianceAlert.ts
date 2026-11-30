export function getComplianceAlertEmailTemplate(input: {
  recipientName: string;
  title: string;
  message: string;
  appUrl: string;
}): { subject: string; html: string } {
  const subject = input.title;
  const paragraphs = input.message
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  const body = paragraphs
    .map(
      (part) =>
        `<p style="margin:0 0 16px;font-size:15px;color:#1d1d1f;line-height:1.6;">${escapeHtml(part).replace(/\n/g, "<br />")}</p>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Georgia,'Times New Roman',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" style="max-width:560px;background:#ffffff;border:1px solid #d9dce3;">
          <tr>
            <td style="padding:28px 32px 8px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#5c6570;">Adminstro</p>
              <h1 style="margin:12px 0 0;font-size:20px;font-weight:600;color:#1a1d23;line-height:1.35;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(input.title)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 8px;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0 0 16px;font-size:15px;color:#1d1d1f;line-height:1.6;">Dear ${escapeHtml(input.recipientName.trim() || "Colleague")},</p>
              ${body}
              <p style="margin:0;font-size:15px;color:#1d1d1f;line-height:1.6;">Regards,<br />Adminstro</p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 28px;font-family:Arial,Helvetica,sans-serif;">
              <a href="${escapeHtml(input.appUrl)}" style="display:inline-block;background:#1a1d23;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;">Open the record</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
