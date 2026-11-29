import os


class Settings:
    app_env = os.getenv("APP_ENV", "development")
    database_url = os.getenv(
        "DATABASE_URL",
        "mysql+pymysql://taskflow:taskflow@localhost:3306/taskflow",
    )
    secret_key = os.getenv("SECRET_KEY", "")
    initial_admin_email = os.getenv("INITIAL_ADMIN_EMAIL", "").strip().lower()
    initial_admin_token = os.getenv("INITIAL_ADMIN_TOKEN", "")
    frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    smtp_host = os.getenv("SMTP_HOST", "")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_username = os.getenv("SMTP_USERNAME", "")
    smtp_password = os.getenv("SMTP_PASSWORD", "")
    smtp_from = os.getenv("SMTP_FROM", "TaskFlow <no-reply@localhost>")
    smtp_use_tls = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    cookie_secure = os.getenv("COOKIE_SECURE", "true").lower() == "true"
    cors_origins = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://localhost:8080"
        ).split(",")
        if origin.strip()
    ]

    def validate(self) -> None:
        if len(self.secret_key) < 32:
            raise RuntimeError("SECRET_KEY must be configured with at least 32 characters.")


settings = Settings()
