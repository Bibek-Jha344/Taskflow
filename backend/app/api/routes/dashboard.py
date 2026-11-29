from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_user
from app.models import Task, User
from app.schemas import ActivityDay, DashboardSummary, ProjectSummary

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def dashboard_summary(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> DashboardSummary:
    task_filters = [Task.user_id == user.id]
    today = date.today()
    total_tasks = db.scalar(
        select(func.count()).select_from(Task).where(*task_filters)
    ) or 0
    in_progress = db.scalar(
        select(func.count()).select_from(Task).where(*task_filters, Task.status == "In progress")
    ) or 0
    completed = db.scalar(
        select(func.count()).select_from(Task).where(*task_filters, Task.status == "Completed")
    ) or 0
    overdue = db.scalar(
        select(func.count()).select_from(Task).where(
            *task_filters,
            Task.status != "Completed",
            Task.due_date < today,
        )
    ) or 0
    project_rows = db.execute(
        select(
            Task.project,
            func.count(Task.id),
            func.sum(case((Task.status == "Completed", 1), else_=0)),
        )
        .where(*task_filters)
        .group_by(Task.project)
        .order_by(func.count(Task.id).desc(), Task.project.asc())
        .limit(6)
    ).all()
    projects = [
        ProjectSummary(
            name=name,
            total=int(total),
            completed=int(completed_count or 0),
            percent=round(100 * int(completed_count or 0) / int(total)) if total else 0,
        )
        for name, total, completed_count in project_rows
    ]

    start = today - timedelta(days=6)
    created_rows = db.execute(
        select(Task.created_at, Task.status, Task.updated_at)
        .where(*task_filters, Task.created_at >= start)
        .order_by(Task.created_at.asc())
    ).all()
    activity_by_day = {start + timedelta(days=index): {"created": 0, "completed": 0} for index in range(7)}
    for created_at, task_status, updated_at in created_rows:
        created_day = created_at.date()
        if created_day in activity_by_day:
            activity_by_day[created_day]["created"] += 1
        completed_day = updated_at.date()
        if task_status == "Completed" and completed_day in activity_by_day:
            activity_by_day[completed_day]["completed"] += 1
    activity = [
        ActivityDay(date=day, **counts)
        for day, counts in activity_by_day.items()
    ]
    recent_tasks = db.scalars(
        select(Task)
        .where(*task_filters)
        .order_by(Task.created_at.desc(), Task.id.desc())
        .limit(5)
    ).all()
    return DashboardSummary(
        total_tasks=total_tasks,
        in_progress=in_progress,
        completed=completed,
        overdue=overdue,
        projects=projects,
        activity=activity,
        recent_tasks=recent_tasks,
    )
