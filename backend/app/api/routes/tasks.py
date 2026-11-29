from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, case, desc, func, or_, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user
from app.models import Task, User
from app.schemas import PaginatedTasks, TaskCreate, TaskResponse, TaskUpdate

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=PaginatedTasks)
def list_tasks(
    q: str | None = Query(default=None, max_length=120),
    project: str | None = Query(default=None, max_length=120),
    task_status: str | None = Query(default=None, alias="status", pattern="^(In progress|To do|Completed)$"),
    priority: str | None = Query(default=None, pattern="^(High|Medium|Low)$"),
    due_after: date | None = None,
    due_before: date | None = None,
    sort_by: Literal["created_at", "due_date", "priority", "title"] = "created_at",
    sort_order: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PaginatedTasks:
    filters = [Task.user_id == user.id]
    if task_status:
        filters.append(Task.status == task_status)
    if project and project.strip():
        filters.append(Task.project == project.strip())
    if priority:
        filters.append(Task.priority == priority)
    if due_after:
        filters.append(Task.due_date >= due_after)
    if due_before:
        filters.append(Task.due_date <= due_before)
    if q and q.strip():
        search = f"%{q.strip()}%"
        filters.append(or_(Task.title.ilike(search), Task.project.ilike(search), Task.description.ilike(search)))
    total = db.scalar(select(func.count()).select_from(Task).where(*filters)) or 0
    sort_column = (
        case((Task.priority == "High", 3), (Task.priority == "Medium", 2), else_=1)
        if sort_by == "priority"
        else getattr(Task, sort_by)
    )
    ordering = asc(sort_column) if sort_order == "asc" else desc(sort_column)
    rows = db.scalars(
        select(Task)
        .where(*filters)
        .order_by(ordering, Task.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return PaginatedTasks(items=rows, total=total, page=page, page_size=page_size)


@router.post("", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Task:
    task = Task(user_id=user.id, **payload.model_dump())
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Task:
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> None:
    task = db.scalar(select(Task).where(Task.id == task_id, Task.user_id == user.id))
    if task is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    db.delete(task)
    db.commit()
