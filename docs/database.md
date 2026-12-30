# Database

PostgreSQL through Prisma. The schema is `prisma/schema.prisma`; migrations are in `prisma/migrations`.

## Entity relationship diagram

```mermaid
erDiagram
  users ||--o| student_profiles : has
  users ||--o| teacher_profiles : has
  users ||--o{ classes : teaches
  users ||--o{ class_students : joins
  classes ||--o{ class_students : contains
  courses |o--o{ classes : "used by"
  courses ||--o{ learning_levels : contains
  learning_levels ||--o{ lessons : contains
  learning_levels ||--o{ missions : contains
  users |o--o{ lessons : authors
  users |o--o{ missions : authors
  lessons ||--o{ lesson_content : "made of"
  lessons ||--o{ student_progress : tracks
  users ||--o{ student_progress : makes
  missions ||--o{ mission_tasks : asks
  missions ||--o{ test_cases : "checked by"
  missions ||--o{ student_submissions : receives
  users ||--o{ student_submissions : writes
  student_submissions ||--o{ submission_versions : keeps
  submission_versions ||--o{ execution_results : produces
  test_cases |o--o{ execution_results : "measured by"
  student_submissions ||--o{ feedback : gets
  users ||--o{ feedback : gives
  classes ||--o{ assignments : gets
  missions ||--o{ assignments : "assigned as"
  users ||--o{ assignments : creates
  users |o--o{ assignments : "targeted by"
  assignments ||--o{ assignment_submissions : collects
  users ||--o{ assignment_submissions : hands_in
  student_submissions ||--o{ assignment_submissions : fulfils
  users ||--o{ projects : saves
  users ||--o{ xp_events : earns
  users ||--o{ student_achievements : earns
  achievements ||--o{ student_achievements : "awarded as"
  users ||--o{ learning_sessions : spends
  users ||--o{ ai_tutor_usage : uses
```

`flowchart_templates` and `system_settings` have no relations.

## Relationships that matter

- **Course content.** A course has levels, a level has lessons and missions, and a lesson has ordered `lesson_content` parts (text, example, quiz, order). Deleting a parent deletes its content. The default course is open to every student; other courses are reached through a class.
- **Classes.** `class_students` joins students and classes. A teacher who still has classes cannot be deleted. Accounts are disabled rather than deleted.
- **Submissions.** There is one `student_submissions` row per student and mission, holding the current draft and best score. Every graded attempt is also copied to `submission_versions` with its test results and is never changed.
- **Assignments.** An assignment belongs to a class. When `student_id` is set it targets only that student. `assignment_submissions` points to the normal submission, so work is never stored twice.
- **Progress.** `student_progress` covers lessons. Mission progress comes from submissions. Percentages are calculated when read.
- **Rewards.** `xp_events` is unique on user, reason and reference. `student_profiles.xp` is the running total.
- **Learning time.** `learning_sessions` has one row per student and day, filled by a heartbeat while the page is in use.

## Changing the schema

```bash
npx prisma migrate dev --name what_changed   # development: creates and applies a migration
npm run db:migrate                           # other environments: applies existing migrations
```

The seed can run again safely. It refreshes templates and achievements, and adds levels or settings that are missing. Existing levels, settings and student work are left alone, because teachers may have edited them.
