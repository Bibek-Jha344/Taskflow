import type { User } from "./auth";

export type TaskStatus = "In progress" | "To do" | "Completed";
export type TaskPriority = "High" | "Medium" | "Low";

export interface Task {
  id: string;
  title: string;
  project: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string;
  assignees: string[];
  color: string;
}

export const people: User[] = [
  { id: "usr-1", name: "Bibek Jha", email: "aarav@taskflow.in", role: "admin", initials: "BJ" },
  { id: "usr-2", name: "Priya Patel", email: "priya@taskflow.in", role: "member", initials: "PP" },
  { id: "usr-3", name: "Rohan Mehta", email: "rohan@taskflow.in", role: "member", initials: "RM" },
  { id: "usr-4", name: "Ananya Iyer", email: "ananya@taskflow.in", role: "member", initials: "AI" },
  { id: "usr-5", name: "Vikram Singh", email: "vikram@taskflow.in", role: "member", initials: "VS" },
];

export const initialTasks: Task[] = [
  { id: "TSK-1024", title: "Redesign the onboarding flow", project: "Website redesign", status: "In progress", priority: "High", dueDate: "Today", assignees: ["BJ", "PP"], color: "lavender" },
  { id: "TSK-1023", title: "Write product launch announcement", project: "Marketing site", status: "To do", priority: "Medium", dueDate: "Today", assignees: ["RM"], color: "rose" },
  { id: "TSK-1022", title: "Review Q3 customer feedback", project: "Customer research", status: "Completed", priority: "Low", dueDate: "Yesterday", assignees: ["AI", "VS"], color: "amber" },
  { id: "TSK-1021", title: "Finalize mobile navigation", project: "Mobile app", status: "In progress", priority: "High", dueDate: "Nov 28", assignees: ["PP", "BJ"], color: "mint" },
  { id: "TSK-1020", title: "Prepare sprint planning notes", project: "Product planning", status: "To do", priority: "Low", dueDate: "Nov 29", assignees: ["VS"], color: "sky" },
  { id: "TSK-1019", title: "Update component documentation", project: "Design system", status: "Completed", priority: "Medium", dueDate: "Nov 27", assignees: ["RM", "AI"], color: "peach" },
  { id: "TSK-1018", title: "Audit accessibility on key pages", project: "Website redesign", status: "In progress", priority: "Medium", dueDate: "Dec 02", assignees: ["AI"], color: "mint" },
  { id: "TSK-1017", title: "Create social media templates", project: "Marketing site", status: "To do", priority: "High", dueDate: "Dec 03", assignees: ["VS", "RM"], color: "rose" },
  { id: "TSK-1016", title: "Set up analytics dashboard", project: "Product planning", status: "Completed", priority: "Low", dueDate: "Nov 25", assignees: ["PP"], color: "lavender" },
];
