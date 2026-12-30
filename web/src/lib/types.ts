export type WorkItem = {
  text: string;
  at: string;
};

export type Task = {
  id: number;
  phase: string;
  subPhase: string;
  name?: string;
  location: string;
  description: string;
  manpower: number;
  engineer: string;
  start: string;
  end: string;
  days: number;
  percentDone: number;
  paused?: boolean;
  pauseReason?: string;
  resumeAt?: string;
  workDone?: WorkItem[];
  workRemaining?: WorkItem[];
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

export type TaskInput = Omit<Task, "id" | "days" | "workDone" | "workRemaining"> & {
  days?: number;
  workDone?: Array<WorkItem | string> | string;
  workRemaining?: Array<WorkItem | string> | string;
};
