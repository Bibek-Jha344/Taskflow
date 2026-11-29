import smtplib
from email.message import EmailMessage
from html import escape
from urllib.parse import quote

from app.core.config import settings


def send_account_email(recipient: str, subject: str, intro: str, token: str, action: str) -> None:
    if not settings.smtp_host:
        raise RuntimeError("Email delivery is not configured.")

    url = f"{settings.frontend_url}/{action}?token={quote(token)}"
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from
    message["To"] = recipient
    message.set_content(f"{intro}\n\n{url}\n\nIf you did not expect this message, you can ignore it.")
    message.add_alternative(
        f"<p>{escape(intro)}</p><p><a href=\"{escape(url, quote=True)}\">"
        f"{escape(subject)}</a></p><p>If you did not expect this message, you can ignore it.</p>",
        subtype="html",
    )

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        if settings.smtp_username:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
