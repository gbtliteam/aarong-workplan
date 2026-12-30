export type PlatformRole =
  | "super_admin"
  | "project_admin"
  | "editor"
  | "viewer";

export type User = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: PlatformRole;
  active: boolean;
  createdAt: string;
};

export type Project = {
  id: string;
  name: string;
  /** Public URL path: /{slug} — no login required */
  slug: string;
  client: string;
  submittedBy: string;
  projectStartDate: string;
  status: "active" | "archived";
  /** Uses existing aarong:workplan store — public view data stays as-is */
  legacyWorkplan: boolean;
  /** Project-level temporary stop notice shown in public view header */
  tempStop?: boolean;
  tempStopReason?: string;
  createdAt: string;
  updatedAt: string;
};

export type ProjectMember = {
  userId: string;
  projectId: string;
  role: Exclude<PlatformRole, "super_admin">;
};

export type PlatformState = {
  users: User[];
  projects: Project[];
  members: ProjectMember[];
  /** Set after first Aarong seed so a later delete is not undone */
  seededAarong?: boolean;
};

export type PublicUser = Omit<User, "passwordHash">;
