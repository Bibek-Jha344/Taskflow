from datetime import datetime, timedelta, timezone
import secrets
import smtplib

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import require_admin
from app.core.config import settings
from app.email import send_account_email
from app.models import User
from app.schemas import InvitationRequest, InvitationResponse, RoleUpdate, UserResponse
from app.security import hash_password, token_digest
from app.limiter import limiter

router = APIRouter(prefix="/admin/users", tags=["administration"])


@router.get("", response_model=list[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> list[User]:
    return list(db.scalars(select(User).order_by(User.created_at.desc())).all())


@router.post("/invites", response_model=InvitationResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/hour")
def invite_user(
    request: Request,
    response: Response,
    payload: InvitationRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
) -> InvitationResponse:
    email = str(payload.email).lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists.")

    token = secrets.token_urlsafe(32)
    user = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(secrets.token_urlsafe(48)),
        role="member",
        is_active=False,
        invite_token_hash=token_digest(token),
        invite_expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    )
    db.add(user)
    try:
        send_account_email(
            user.email,
            "You’re invited to TaskFlow",
            f"{payload.name}, accept this invitation to join your TaskFlow team. It expires in seven days.",
            token,
            "accept-invite",
        )
        db.commit()
    except (OSError, RuntimeError, smtplib.SMTPException) as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email delivery is unavailable. The invitation was not created.",
        ) from exc
    return InvitationResponse(email=email)


@router.patch("/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if user.id == admin.id and payload.role != "admin":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You cannot remove your own administrator role.")
    if user.role == "admin" and payload.role != "admin":
        admin_count = db.scalar(select(func.count()).select_from(User).where(User.role == "admin")) or 0
        if admin_count <= 1:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="The last administrator cannot be demoted.")
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return user
