// Hand-authored to mirror supabase/migrations/0001_init.sql.
// Once the project is linked, regenerate with:
//   npx supabase gen types typescript --linked > types/database.ts

// 'super_admin' is the hidden owner tier (see 0003_super_admin.sql). It is
// never assignable through the UI — AssignableRole is what forms may set.
export type UserRole = "admin" | "employee" | "super_admin";
export type AssignableRole = "admin" | "employee";
export type AccountStatus = "active" | "disabled";
export type AttendanceStatus = "working" | "completed" | "incomplete";
export type RosterStatus = AttendanceStatus | "absent";

// NOTE: these are `type` aliases, not `interface`s, on purpose. Plain
// interfaces don't structurally satisfy `Record<string, unknown>` inside a
// conditional-type check, which is exactly how @supabase/postgrest-js
// validates the Database generic — an interface here silently makes every
// table/view/RPC resolve to `never`. Type aliases don't have that problem.

export type Profile = {
  id: string;
  employee_code: string | null;
  full_name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  must_change_password: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Attendance = {
  id: string;
  user_id: string;
  work_date: string;
  time_in: string;
  time_out: string | null;
  total_minutes: number | null;
  status: AttendanceStatus;
  remarks: string | null;
  is_corrected: boolean;
  last_modified_by: string | null;
  created_at: string;
  updated_at: string;
};

export type AttendanceDetail = Attendance & {
  full_name: string;
  email: string;
  employee_code: string | null;
};

export type AttendanceLog = {
  id: string;
  attendance_id: string | null;
  user_id: string;
  action: "clock_in" | "clock_out" | "create" | "correct" | "auto_incomplete";
  old_value: Record<string, unknown> | null;
  new_value: Record<string, unknown> | null;
  changed_fields: string[] | null;
  reason: string | null;
  performed_by: string | null;
  created_at: string;
};

export type RosterRow = {
  user_id: string;
  full_name: string;
  email: string;
  employee_code: string | null;
  attendance_id: string | null;
  time_in: string | null;
  time_out: string | null;
  total_minutes: number | null;
  status: RosterStatus;
};

export type AppSettings = {
  id: true;
  timezone: string;
  work_start_time: string;
  grace_minutes: number;
  standard_hours: number;
  updated_at: string;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Partial<Profile> & { id: string; full_name: string; email: string };
        Update: Partial<Profile>;
        Relationships: [];
      };
      // Writes go through RPCs only (clock_in / clock_out / admin_correct_attendance).
      attendance: {
        Row: Attendance;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      attendance_logs: {
        Row: AttendanceLog;
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [
          {
            foreignKeyName: "attendance_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_logs_performed_by_fkey";
            columns: ["performed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      app_settings: {
        Row: AppSettings;
        Insert: Record<string, never>;
        Update: Partial<AppSettings>;
        Relationships: [];
      };
    };
    Views: {
      v_attendance_detail: {
        Row: AttendanceDetail;
        Relationships: [];
      };
    };
    Functions: {
      clock_in: { Args: { p_remarks?: string | null }; Returns: Attendance };
      clock_out: { Args: { p_remarks?: string | null }; Returns: Attendance };
      admin_correct_attendance: {
        Args: {
          p_attendance_id: string;
          p_time_in: string;
          p_time_out: string | null;
          p_status: AttendanceStatus;
          p_reason: string;
        };
        Returns: Attendance;
      };
      admin_create_attendance: {
        Args: {
          p_user_id: string;
          p_work_date: string;
          p_time_in: string;
          p_time_out: string | null;
          p_reason: string;
        };
        Returns: Attendance;
      };
      fn_daily_roster_guarded: {
        Args: { p_date: string };
        Returns: RosterRow[];
      };
    };
  };
}
