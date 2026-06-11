"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BranchesTab } from "./branches-tab";
import { CohortsTab } from "./cohorts-tab";
import { CoursesTab } from "./courses-tab";
import { StaffTab } from "./staff-tab";
import type {
  BranchRow,
  CohortWithRelations,
  CourseWithModules,
  ProfileWithBranch,
} from "./types";

export function AdminConsole({
  branches,
  courses,
  cohorts,
  staff,
  currentUserId,
}: {
  branches: BranchRow[];
  courses: CourseWithModules[];
  cohorts: CohortWithRelations[];
  staff: ProfileWithBranch[];
  currentUserId: string;
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="border-b pb-4">
        <h1 className="text-2xl font-semibold tracking-tight">
          Super Admin Console
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure branches, training courses, ordered modules, cohorts, and
          staff accounts.
        </p>
      </div>

      <Tabs defaultValue="branches" className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 p-1 sm:w-fit">
          <TabsTrigger value="branches" className="h-9 px-3">
            Branches ({branches.length})
          </TabsTrigger>
          <TabsTrigger value="courses" className="h-9 px-3">
            Courses &amp; Modules ({courses.length})
          </TabsTrigger>
          <TabsTrigger value="cohorts" className="h-9 px-3">
            Cohorts ({cohorts.length})
          </TabsTrigger>
          <TabsTrigger value="staff" className="h-9 px-3">
            Staff &amp; Trainers ({staff.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="branches" className="pt-2">
          <BranchesTab branches={branches} />
        </TabsContent>

        <TabsContent value="courses" className="pt-2">
          <CoursesTab courses={courses} />
        </TabsContent>

        <TabsContent value="cohorts" className="pt-2">
          <CohortsTab
            cohorts={cohorts}
            branches={branches}
            courses={courses}
          />
        </TabsContent>

        <TabsContent value="staff" className="pt-2">
          <StaffTab
            staff={staff}
            branches={branches}
            currentUserId={currentUserId}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
