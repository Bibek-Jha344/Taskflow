from datetime import datetime, timedelta, timezone
import secrets
import smtplib

import jwt
from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db import get_db
from app.email import send_account_email
from app.models import User
from app.schemas import (
    AuthResponse,
    InvitationRequest,
    InvitationResponse,
    LoginRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    SignupRequest,
    UserResponse,
)
from app.security import (
    ACCESS_TOKEN_MINUTES,
    REFRESH_TOKEN_DAYS,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    token_digest,
    verify_password,
)
from app.limiter import limiter

router = APIRouter(prefix="/auth", tags=["authentication"])
REFRESH_COOKIE = "taskflow_refresh"
REFRESH_COOKIE_PATH = "/api/v1/auth"
ONE_HOUR = 60 * 60


def _send_link_or_fail(email: str, subject: str, intro: str, token: str, action: str) -> None:
    try:
        send_account_email(email, subject, intro, token, action)
    except (OSError, RuntimeError, smtplib.SMTPException) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery is unavailable. Please try again later.",
        ) from exc


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=token,
        max_age=REFRESH_TOKEN_DAYS * 24 * 60 * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path=REFRESH_COOKIE_PATH,
    )


def _issue_session(user: User, response: Response) -> AuthResponse:
    refresh_token, expires_at = create_refresh_token(user.id)
    user.refresh_token_hash = token_digest(refresh_token)
    user.refresh_expires_at = expires_at
    response.headers["Cache-Control"] = "no-store"
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(
        access_token=create_access_token(user.id),
        expires_in=ACCESS_TOKEN_MINUTES * 60,
        user=UserResponse.model_validate(user),
    )


@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(
    payload: SignupRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    normalized_email = str(payload.email).lower()
    if db.scalar(select(User.id).where(User.email == normalized_email)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    try:
        password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    user = User(
        name=payload.name,
        email=normalized_email,
        password_hash=password_hash,
        role="member",
    )
    db.add(user)
    db.flush()
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/accept-invite", response_model=AuthResponse)
def accept_invitation(
    payload: PasswordResetConfirm,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    token_hash = token_digest(payload.token)
    user = db.scalar(select(User).where(User.invite_token_hash == token_hash))
    expires_at = user.invite_expires_at if user else None
    if user is None or expires_at is None or expires_at.replace(tzinfo=timezone.utc) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This invitation is invalid or expired.")
    try:
        user.password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    user.is_active = True
    user.invite_token_hash = None
    user.invite_expires_at = None
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/password-reset/request", status_code=status.HTTP_202_ACCEPTED)
@limiter.limit("3/hour")
def request_password_reset(
    request: Request,
    response: Response,
    payload: PasswordResetRequest,
    db: Session = Depends(get_db),
) -> dict[str, str]:
    email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == email, User.is_active.is_(True)))
    if user is not None:
        token = secrets.token_urlsafe(32)
        user.reset_token_hash = token_digest(token)
        user.reset_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
        _send_link_or_fail(
            user.email,
            "Reset your TaskFlow password",
            "Use this one-time link to reset your TaskFlow password. It expires in one hour.",
            token,
            "reset-password",
        )
        db.commit()
    return {"message": "If an active account exists for this address, a password reset email has been sent."}


@router.post("/password-reset/confirm", response_model=AuthResponse)
def confirm_password_reset(
    payload: PasswordResetConfirm,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    user = db.scalar(select(User).where(User.reset_token_hash == token_digest(payload.token)))
    expires_at = user.reset_expires_at if user else None
    if user is None or expires_at is None or expires_at.replace(tzinfo=timezone.utc) <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This password reset link is invalid or expired.")
    try:
        user.password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    user.reset_token_hash = None
    user.reset_expires_at = None
    user.refresh_token_hash = None
    user.refresh_expires_at = None
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/bootstrap-admin", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def bootstrap_admin(
    payload: SignupRequest,
    response: Response,
    db: Session = Depends(get_db),
    bootstrap_token: str | None = Header(default=None, alias="X-TaskFlow-Bootstrap-Token"),
) -> AuthResponse:
    if (
        not settings.initial_admin_token
        or not bootstrap_token
        or not secrets_compare(bootstrap_token, settings.initial_admin_token)
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid bootstrap credentials.")
    normalized_email = str(payload.email).lower()
    if not settings.initial_admin_email or normalized_email != settings.initial_admin_email:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Email does not match the configured administrator.")
    admin_count = db.scalar(select(func.count()).select_from(User).where(User.role == "admin")) or 0
    if admin_count:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An administrator has already been created.")
    if db.scalar(select(User.id).where(User.email == normalized_email)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")
    try:
        password_hash = hash_password(payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    user = User(name=payload.name, email=normalized_email, password_hash=password_hash, role="admin")
    db.add(user)
    db.flush()
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/login", response_model=AuthResponse)
@limiter.limit("5/minute")
def login(
    request: Request,
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    normalized_email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect.")
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/refresh", response_model=AuthResponse)
def refresh(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthResponse:
    token = request.cookies.get(REFRESH_COOKIE)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token is required.")
    try:
        user_id = decode_token(token, "refresh")
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token is invalid or expired.") from exc
    user = db.get(User, user_id)
    now = datetime.now(timezone.utc)
    expires_at = user.refresh_expires_at if user else None
    if (
        user is None
        or user.refresh_token_hash is None
        or not secrets_compare(token_digest(token), user.refresh_token_hash)
        or expires_at is None
        or expires_at.replace(tzinfo=timezone.utc) <= now
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token is invalid or expired.")
    result = _issue_session(user, response)
    db.commit()
    return result


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    request: Request,
    db: Session = Depends(get_db),
) -> Response:
    token = request.cookies.get(REFRESH_COOKIE)
    if token:
        try:
            user_id = decode_token(token, "refresh")
        except jwt.InvalidTokenError:
            user_id = None
        if user_id is not None:
            user = db.get(User, user_id)
            if user and user.refresh_token_hash and secrets_compare(token_digest(token), user.refresh_token_hash):
                user.refresh_token_hash = None
                user.refresh_expires_at = None
                db.commit()
    response.delete_cookie(
        REFRESH_COOKIE,
        path=REFRESH_COOKIE_PATH,
        secure=settings.cookie_secure,
        httponly=True,
        samesite="strict",
    )
    response.headers["Cache-Control"] = "no-store"
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


def secrets_compare(left: str, right: str) -> bool:
    import hmac

    return hmac.compare_digest(left, right)
