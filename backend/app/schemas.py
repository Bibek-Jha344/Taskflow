from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator
from typing_extensions import Annotated


class StrictSchema(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


Password = Annotated[str, StringConstraints(min_length=8, max_length=72)]


class SignupRequest(StrictSchema):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr
    password: Password


class PasswordResetRequest(StrictSchema):
    email: EmailStr


class PasswordResetConfirm(StrictSchema):
    token: str = Field(min_length=32, max_length=256)
    password: Password


class InvitationRequest(StrictSchema):
    name: str = Field(min_length=1, max_length=120)
    email: EmailStr


class InvitationResponse(BaseModel):
    email: EmailStr
    status: Literal["invited"] = "invited"


class LoginRequest(StrictSchema):
    email: EmailStr
    password: Password


class UserResponse(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: Literal["admin", "member"]
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserResponse


class RoleUpdate(StrictSchema):
    role: Literal["admin", "member"]


class TaskCreate(StrictSchema):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    project: str = Field(default="General", min_length=1, max_length=120)
    status: Literal["In progress", "To do", "Completed"] = "To do"
    priority: Literal["High", "Medium", "Low"] = "Medium"
    due_date: date | None = None


class TaskUpdate(StrictSchema):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    project: str | None = Field(default=None, min_length=1, max_length=120)
    status: Literal["In progress", "To do", "Completed"] | None = None
    priority: Literal["High", "Medium", "Low"] | None = None
    due_date: date | None = None

    @model_validator(mode="after")
    def reject_null_non_nullable_fields(self) -> "TaskUpdate":
        for field in ("title", "project", "status", "priority"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null.")
        return self


class TaskResponse(BaseModel):
    id: int
    user_id: int
    title: str
    description: str | None
    project: str
    status: Literal["In progress", "To do", "Completed"]
    priority: Literal["High", "Medium", "Low"]
    due_date: date | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PaginatedTasks(BaseModel):
    items: list[TaskResponse]
    total: int
    page: int
    page_size: int


class ProjectSummary(BaseModel):
    name: str
    total: int
    completed: int
    percent: int


class ActivityDay(BaseModel):
    date: date
    created: int
    completed: int


class DashboardSummary(BaseModel):
    total_tasks: int
    in_progress: int
    completed: int
    overdue: int
    projects: list[ProjectSummary]
    activity: list[ActivityDay]
    recent_tasks: list[TaskResponse]
