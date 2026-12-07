export type Task = {
  id: number;
  phase: string;
  subPhase: string;
  location: string;
  description: string;
  manpower: number;
  engineer: string;
  start: string;
  end: string;
  days: number;
  percentDone: number;
  workDone?: string[];
  workRemaining?: string[];
  workUpdatedAt?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type Workplan = {
  title: string;
  submittedBy: string;
  client: string;
  projectStartDate: string;
  phases: string[];
  tasks: Task[];
};

export type TaskInput = Omit<Task, "id" | "days"> & { days?: number };
