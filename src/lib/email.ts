
type SendEmailResult = {
  success: boolean;
};

export async function sendEmail(
  to: string,
  subject: string,
  html: string
): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.FROM_EMAIL;

  if (!apiKey || !from) {
    throw new Error(
      "Email configuration is missing. Configure RESEND_API_KEY and FROM_EMAIL."
    );
  }

  if (!to.trim() || !subject.trim() || !html.trim()) {
    throw new Error("Email recipient, subject and content are required.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      html,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = await response.text();

    console.error(
      "Resend email error:",
      response.status,
      detail.slice(0, 500)
    );

    throw new Error("Unable to send email.");
  }

  return { success: true };
}
