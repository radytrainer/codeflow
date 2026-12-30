# MASTER PROJECT PROMPT: CODEFLOW
## Interactive Visual Programming & Logic Learning Platform

Act as a **Senior Full-Stack Engineer, Software Architect, Educational Technology Specialist, UI/UX Designer, and Computer Science Instructor**.

Your task is to design and build a complete, modern, production-ready educational web application called **CodeFlow**.

Do not build only a landing page or UI prototype. Build a fully functional application with a working flowchart editor, code editor, code generation, execution engine, interactive learning activities, student progress tracking, and teacher management dashboard.

Think carefully about the architecture before implementation. Build the application in manageable phases, test each phase, and ensure all features work together.

---

# 1. PRODUCT VISION

**Application name:** CodeFlow

**Tagline:** Think. Draw. Code. Execute.

**Main objective:**

Help students learn programming logic and computational thinking before and during their programming journey.

Students should understand the relationship between:

1. Problem-solving.
2. Algorithms.
3. Flowcharts.
4. Programming code.
5. Program execution.
6. Debugging.
7. Logical thinking.

The platform should make programming fun, interactive, visual, practical, and progressively challenging.

The application must support two programming languages:

- Python
- JavaScript

The application should support four main learning approaches:

### Mode A: Flowchart to Code

Students receive a programming problem.

They drag and drop flowchart blocks, connect them, and construct the correct algorithm.

The application automatically generates equivalent Python and JavaScript code.

### Mode B: Code to Flowchart

Students receive a programming problem and write Python or JavaScript.

The application parses their code and automatically generates a corresponding flowchart for supported syntax.

### Mode C: Predict the Output

Students receive an existing flowchart or program.

They must predict the output before executing it.

The application checks their answer and explains the execution.

### Mode D: Debug the Logic

Students receive an incorrect flowchart or code.

They must identify the problem, correct the logic, and run test cases to verify their solution.

---

# 2. TECHNOLOGY STACK

Use the following technologies.

## Frontend

- Next.js (App Router)
- TypeScript
- React
- Tailwind CSS
- shadcn/ui
- Lucide React
- Framer Motion
- React Flow (`@xyflow/react`)

## Flowchart Editor

Use React Flow for:

- Drag-and-drop nodes.
- Connecting nodes.
- Custom node components.
- Connection validation.
- Zoom and pan.
- MiniMap.
- Controls.
- Node selection.
- Node configuration.
- Delete and duplicate.
- Undo and redo.
- Auto-layout where practical.
- Import/export JSON.

## Code Editor

Use Monaco Editor.

Requirements:

- Python syntax highlighting.
- JavaScript syntax highlighting.
- Line numbers.
- Auto indentation.
- Code formatting.
- Error highlighting.
- Read-only and editable modes.
- Dark and light themes.
- Code copy and download.

## Execution Engine

Python:
- Pyodide running inside a Web Worker.
- Support standard beginner-level Python programming.
- Capture input and output.
- Capture execution errors.
- Limit execution time and output size.

JavaScript:
- Dedicated Web Worker.
- Safe execution environment.
- Capture console.log output.
- Capture runtime errors.
- Support controlled user input.
- Limit execution time and output size.

Never execute arbitrary student code directly on the backend server.

## Backend

- Next.js API routes or server-side services.
- Node.js.
- PostgreSQL.
- Prisma ORM or Drizzle ORM.
- Firebase Authentication.

## Infrastructure

- Docker.
- Docker Compose.
- PostgreSQL.
- Environment variables.
- Production-ready deployment configuration.
- OVHcloud-compatible deployment.

Use reusable components, clean architecture, type safety, and modular services.

---

# 3. MOST IMPORTANT: SHARED LOGIC ENGINE

Design a shared intermediate representation (IR) that connects the flowchart editor, code generators, code parsers, and execution engine.

Do not implement flowchart-to-code and code-to-flowchart as unrelated systems.

The architecture should work like this:

Flowchart Editor
       |
       v
Shared Logic Representation (IR)
       |
       +----> Python Generator
       |
       +----> JavaScript Generator
       |
       +----> Execution Engine

Python Code
       |
       v
Python Parser / AST
       |
       v
Shared Logic Representation (IR)

JavaScript Code
       |
       v
JavaScript Parser / AST
       |
       v
Shared Logic Representation (IR)

The shared IR should support:

- Program start.
- Program end.
- Variable assignment.
- Input.
- Output.
- Arithmetic expressions.
- Comparison expressions.
- Boolean expressions.
- If / Else.
- While loops.
- For loops.
- Functions.
- Function calls.
- Return statements.
- Arrays / Lists.
- Basic array operations.

Define a clear, typed schema for every supported node.

Example conceptual structure:

{
  "type": "assignment",
  "id": "node-123",
  "data": {
    "variable": "total",
    "expression": "price * quantity"
  }
}

Implement validation and serialization for the IR.

Important:

- All code generation must use the shared IR.
- All flowchart execution must use the shared IR.
- AST parsing must convert supported syntax into the shared IR.
- Unsupported code must produce clear errors rather than silently generating incorrect flowcharts.
- Preserve source code where possible.
- Document conversion limitations.

---

# 4. APPLICATION STRUCTURE

Create the following main sections.

## Public Pages

- Landing page.
- Features.
- How it works.
- Learning paths.
- Login.
- Registration.
- About CodeFlow.

## Student Application

- Student dashboard.
- Learning paths.
- Levels.
- Lessons.
- Missions.
- Flowchart workspace.
- Code workspace.
- Challenges.
- Achievements.
- Leaderboard.
- My progress.
- Profile.
- Settings.

## Teacher Application

- Teacher dashboard.
- Class management.
- Student management.
- Learning level management.
- Lesson management.
- Mission management.
- Assignment management.
- Submission review.
- Student analytics.
- Reports.
- Settings.

## Admin Application

- User management.
- Role management.
- Course management.
- System configuration.
- Platform analytics.
- Content management.

Implement role-based access control.

Roles:

- Admin
- Teacher
- Student

Students must never access teacher or admin management functions.

---

# 5. STUDENT LEARNING SYSTEM

Build eight progressive learning levels.

Each level contains lessons, explanations, examples, exercises, missions, and assessments.

## LEVEL 1: LOGIC FOUNDATION

Topics:

- What is programming?
- What is an algorithm?
- What is a flowchart?
- Flowchart symbols.
- Start and End.
- Process.
- Input and Output.
- Understanding execution order.
- Sequence structures.

Activities:

- Identify flowchart symbols.
- Arrange instructions in the correct order.
- Connect flowchart blocks.
- Find missing blocks.
- Follow an algorithm manually.
- Convert simple instructions into flowcharts.

Challenges:

- Make a cup of coffee.
- Prepare for school.
- Calculate the sum of two numbers.
- Calculate rectangle area.

## LEVEL 2: INPUT AND OUTPUT

Topics:

- User input.
- Display output.
- Input types.
- Basic data conversion.
- Program execution.

Activities:

- Build a greeting program.
- Ask for student information.
- Calculate age.
- Calculate rectangle perimeter.
- Calculate simple expenses.

## LEVEL 3: VARIABLES AND OPERATORS

Topics:

- Variables.
- Assignment.
- Integers.
- Floats.
- Strings.
- Arithmetic operators.
- Comparison operators.
- Logical operators.

Activities:

- Simple calculator.
- Average score.
- Shopping total.
- Currency calculation.
- Calculate salary.

## LEVEL 4: CONDITIONS

Topics:

- If.
- If / Else.
- Else If / Elif.
- Nested conditions.
- Comparison.
- Logical conditions.

Activities:

- Pass or fail.
- Positive or negative.
- Odd or even.
- Student grading system.
- Age eligibility.
- Discount calculator.

## LEVEL 5: LOOPS

Topics:

- While loops.
- For loops.
- Loop conditions.
- Increment and decrement.
- Break.
- Continue.
- Nested loops.

Activities:

- Count from 1 to 10.
- Sum numbers.
- Multiplication table.
- Print patterns.
- Calculate factorial.
- Number guessing logic.

## LEVEL 6: ARRAYS AND FUNCTIONS

Topics:

- Arrays / Lists.
- Indexing.
- Traversing arrays.
- Finding maximum and minimum.
- Functions.
- Parameters.
- Return values.
- Function calls.

Activities:

- Find the largest number.
- Calculate average.
- Search for an item.
- Student score management.
- Reusable calculator.

## LEVEL 7: NESTED LOGIC

Topics:

- Nested conditions.
- Nested loops.
- Combining functions and arrays.
- Complex algorithms.
- Logical decomposition.

Activities:

- ATM simulation.
- Student grading system.
- Inventory calculations.
- Number guessing game.
- Basic POS logic.

## LEVEL 8: PROBLEM-SOLVING CHALLENGES

Students solve complete programming problems independently.

Example projects:

- Student management logic.
- POS system.
- Simple banking system.
- Inventory management.
- Library management.
- Employee salary calculator.
- Mini booking system.

Each level should have:

1. Introduction.
2. Learning objectives.
3. Explanation.
4. Visual examples.
5. Guided practice.
6. Independent practice.
7. Challenges.
8. Assessment.
9. Completion summary.

Create at least five meaningful missions per level using structured seed data. Do not create empty placeholder lessons.

---

# 6. FLOWCHART EDITOR

This is the core feature of CodeFlow.

Create a professional visual programming workspace.

## Workspace Layout

Use a three-panel layout:

LEFT PANEL:
- Flowchart block toolbox.
- Categories.
- Search blocks.
- Drag-and-drop elements.

CENTER PANEL:
- Flowchart canvas.
- Connectors.
- Zoom and pan.
- MiniMap.
- Grid.
- Selection tools.

RIGHT PANEL:
- Generated Python code.
- Generated JavaScript code.
- Node properties.
- Block configuration.
- Code explanations.

Provide a responsive layout for desktop, tablet, and mobile.

## Flowchart Blocks

Create custom React Flow nodes for:

1. Start.
2. End.
3. Input.
4. Output.
5. Process.
6. Decision.
7. While Loop.
8. For Loop.
9. Function.
10. Function Call.
11. Return.
12. Array Operation.

Every node must have:

- Unique ID.
- Display label.
- Editable properties.
- Input and output handles.
- Validation.
- Node-specific configuration.
- Correct connection behavior.

## Node Configuration Examples

START:
No additional configuration.

INPUT:
Variable name and input type.

Example:
variable = age
type = number

OUTPUT:
Expression to display.

Example:
"Your age is", age

PROCESS:
Assignment or calculation.

Example:
total = price * quantity

DECISION:
Condition.

Example:
score >= 50

Create two outgoing connections:

- TRUE.
- FALSE.

WHILE:
Loop condition and body.

FOR:
Start, stop, step and loop variable.

FUNCTION:
Function name, parameters and body.

## Editor Controls

Implement:

- Add node.
- Delete node.
- Duplicate node.
- Connect nodes.
- Disconnect nodes.
- Undo.
- Redo.
- Clear canvas with confirmation.
- Save.
- Save as.
- Load.
- Export JSON.
- Import JSON.
- Export PNG or SVG where practical.
- Auto-arrange.
- Validate flowchart.
- Run.
- Step execution.
- Reset execution.

## Visual Design

Make each node visually distinguishable.

Use appropriate shapes:

- Start / End: rounded oval.
- Input / Output: parallelogram-like.
- Process: rectangle.
- Decision: diamond.
- Loop: visually distinct loop node.

Show TRUE and FALSE labels on decision connections.

Use animated execution highlighting.

---

# 7. LIVE CODE GENERATION

When students modify the flowchart, automatically generate Python and JavaScript.

Example:

Flowchart:

Start
  |
Input score
  |
score >= 50?
  |
  +-- TRUE --> Output PASS
  |
  +-- FALSE --> Output FAIL
  |
End

Generated Python:

score = float(input("Enter score: "))

if score >= 50:
    print("PASS")
else:
    print("FAIL")

Generated JavaScript:

const score = Number(prompt("Enter score:"));

if (score >= 50) {
    console.log("PASS");
} else {
    console.log("FAIL");
}

Requirements:

- Live updates.
- Syntax highlighting.
- Correct indentation.
- Switch between languages.
- Copy code.
- Download code.
- Explain generated code.
- Display line numbers.
- Display conversion errors.

---

# 8. CODE TO FLOWCHART

Students should be able to write code and generate a flowchart.

Support a documented subset of Python and JavaScript.

Example Python:

score = 75

if score >= 50:
    print("PASS")
else:
    print("FAIL")

Expected flowchart:

START
  |
score = 75
  |
score >= 50?
  |
  +---- YES ----> Print PASS
  |
  +---- NO -----> Print FAIL
  |
END

Requirements:

- Parse Python code using Python AST.
- Parse JavaScript using Babel Parser.
- Convert supported constructs into shared IR.
- Generate flowchart nodes and connections.
- Display syntax errors.
- Display unsupported syntax clearly.
- Preserve source-to-node mapping where possible.
- Avoid pretending unsupported code was converted successfully.

Support progressively:

Phase 1:
- Variables.
- Input.
- Output.
- Arithmetic.
- If / Else.

Phase 2:
- While.
- For.
- Functions.
- Return.

Phase 3:
- Arrays.
- Nested structures.
- More complex supported expressions.

---

# 9. EXECUTION ENGINE AND DEBUGGER

Implement a real visual execution system.

Students should be able to run a flowchart or generated code.

Execution controls:

- Run.
- Pause.
- Resume.
- Next Step.
- Previous Step where execution history permits.
- Restart.
- Execution speed.

When executing a flowchart:

1. Highlight the Start node.
2. Highlight the current node.
3. Show current variable values.
4. Evaluate the current operation.
5. Follow the correct connection.
6. Highlight TRUE or FALSE branches.
7. Update the console.
8. Continue until End.

Create a VARIABLE INSPECTOR.

Example:

| Variable | Type | Value |
|---|---|---|
| score | number | 75 |
| passed | boolean | true |
| name | string | Dara |

Create a CONSOLE PANEL.

Show:

- Program output.
- User input.
- Errors.
- Execution status.
- Execution history.

Create an INPUT SIMULATOR so students can provide values during execution.

## Execution Safety

- Use Pyodide inside Web Workers.
- Execute JavaScript inside dedicated Web Workers.
- Apply timeouts.
- Limit output size.
- Limit memory where supported.
- Handle infinite loops.
- Terminate workers when necessary.
- Never expose server credentials.
- Never execute arbitrary student code directly in the Next.js server process.

For flowchart execution, use the shared IR interpreter and produce execution events that can be replayed visually.

---

# 10. FOUR INTERACTIVE LEARNING MODES

Create a learning mode selection screen.

## MODE A: BUILD FLOWCHART

Student reads a problem and builds the solution.

The application checks:

- Required blocks.
- Correct connections.
- Correct expressions.
- Correct decision branches.
- Correct execution results.

## MODE B: WRITE CODE

Student writes Python or JavaScript.

The application:

- Checks syntax.
- Parses supported code.
- Generates a flowchart.
- Runs test cases.
- Provides feedback.

## MODE C: PREDICT OUTPUT

Display code or a flowchart.

Ask students to predict:

- Output.
- Final variable values.
- Number of loop iterations.
- TRUE/FALSE decisions.
- Program result.

Reveal the answer after submission.

## MODE D: DEBUG THE LOGIC

Give students an incorrect flowchart or code.

Common problems:

- Missing blocks.
- Incorrect connections.
- Incorrect conditions.
- Incorrect calculations.
- Infinite loops.
- Wrong output.
- Incorrect variable updates.

Students must fix the issue and pass the test cases.

---

# 11. GAMIFICATION

Make learning engaging.

Implement:

- XP points.
- Levels.
- Badges.
- Daily missions.
- Learning streaks.
- Achievement notifications.
- Leaderboards.
- Challenge completion.
- Progress indicators.
- Unlockable missions.

Example XP system:

| Activity | XP |
|---|---:|
| Complete a lesson | 20 |
| Complete a mission | 50 |
| Pass all test cases | 30 |
| Solve without hints | 20 |
| Complete a challenge | 100 |
| Perfect assessment | 150 |

Avoid rewarding students only for speed. Accuracy, reasoning, independent problem-solving, and improvement should matter.

Create achievements:

- Logic Beginner.
- Flowchart Master.
- Condition Expert.
- Loop Master.
- Debugging Detective.
- Python Explorer.
- JavaScript Explorer.
- Problem Solver.

---

# 12. AI LEARNING ASSISTANT

Design an optional AI tutor integration.

The AI should help students understand their mistakes without simply giving away answers.

Example:

Student:
"Why does my loop never stop?"

AI Tutor:
"Let's inspect your loop condition. Your variable starts at 1. Can you identify which instruction changes its value?"

Features:

- Explain flowchart blocks.
- Explain code line by line.
- Explain Python versus JavaScript.
- Give progressive hints.
- Identify logical mistakes.
- Suggest practice problems.
- Explain errors in beginner-friendly language.

Important:

- Make AI integration optional.
- Keep the application functional without an AI API key.
- Never send passwords, private student data, or sensitive account information to AI.
- Add usage limits and configurable provider settings.
- Prefer hints before complete solutions.

---

# 13. TEACHER DASHBOARD

Build a complete teacher management system.

## Dashboard Overview

Display:

- Total students.
- Active students.
- Completed missions.
- Average class progress.
- Mission completion rate.
- Students needing support.
- Recent submissions.

## Class Management

Teachers can:

- Create classes.
- Edit classes.
- Add students.
- Remove students.
- Assign learning paths.
- View class progress.

## Learning Management

Teachers can:

- Create lessons.
- Create missions.
- Create assessments.
- Edit learning content.
- Set difficulty.
- Assign deadlines.
- Publish and unpublish activities.

## Assignment Management

Teachers can:

- Assign missions to a class.
- Assign missions to individual students.
- Review submissions.
- View student flowcharts.
- View student source code.
- View execution results.
- Add feedback.
- Track resubmissions.

## Student Analytics

Display:

- Progress by level.
- Flowchart accuracy.
- Coding accuracy.
- Debugging performance.
- Time spent learning.
- Number of attempts.
- Hint usage.
- Frequently failed concepts.

Create useful charts and export reports to CSV or Excel.

---

# 14. DATABASE DESIGN

Use PostgreSQL with Prisma or Drizzle.

Design a normalized relational database.

Required entities:

- users
- student_profiles
- teacher_profiles
- classes
- class_students
- courses
- learning_levels
- lessons
- lesson_content
- missions
- mission_tasks
- flowchart_templates
- student_submissions
- submission_versions
- test_cases
- execution_results
- student_progress
- achievements
- student_achievements
- assignments
- assignment_submissions
- feedback
- learning_sessions
- ai_tutor_usage

Requirements:

- Proper primary keys.
- Foreign keys.
- Appropriate indexes.
- Created and updated timestamps.
- Unique constraints.
- Appropriate cascade behavior.
- Data validation.
- Database migrations.
- Seed data.

Store flowcharts as JSONB.

Store student submissions with:

- Flowchart JSON.
- Programming language.
- Source code.
- Mission ID.
- Test results.
- Submission status.
- Score.
- Timestamp.

Create an ERD and document database relationships.

---

# 15. STUDENT DASHBOARD UI

Design a professional dashboard.

Include:

WELCOME SECTION:
- Student name.
- Learning streak.
- Current level.
- XP points.

CONTINUE LEARNING:
- Last unfinished lesson.
- Continue button.
- Progress percentage.

LEARNING PATH:
- Eight levels.
- Completed, current, and locked states.
- Progress indicators.

DAILY MISSIONS:
- Three daily activities.
- XP rewards.
- Completion status.

MY ACHIEVEMENTS:
- Earned badges.
- Locked badges.
- Achievement progress.

LEARNING ANALYTICS:
- Weekly learning time.
- Mission completion.
- Programming language practice.
- Level progress.

---

# 16. UI/UX DESIGN SYSTEM

The application must look like a modern educational SaaS product.

Design inspiration:

- Linear.
- Notion.
- Replit.
- Scratch.
- Visual Studio Code.
- Modern coding education platforms.

Do not copy their designs.

Create a distinctive CodeFlow visual identity.

## Design Requirements

- Clean modern interface.
- Professional typography.
- Rounded cards.
- Subtle shadows.
- Consistent spacing.
- Smooth transitions.
- Clear visual hierarchy.
- Accessible colors.
- Responsive layouts.
- Light mode.
- Dark mode.

Use a consistent color system.

Suggested semantic node colors:

- Start / End: green.
- Input / Output: blue.
- Process: neutral blue-gray.
- Decision: orange.
- Loops: purple.
- Functions: teal.
- Errors: red.

Do not make the interface overly colorful or childish. It should be attractive to high school and university-level IT students.

## Responsive Design

Desktop:
Full editor with three panels.

Tablet:
Collapsible toolbox and code panel.

Mobile:
Stacked workspace with switchable Flowchart / Code / Console views.

---

# 17. AUTHENTICATION AND PERMISSIONS

Implement Firebase Authentication.

Support:

- Email/password registration.
- Login.
- Logout.
- Password reset.
- User profile.
- Role-based access.

Connect authenticated users to PostgreSQL records.

Implement server-side authorization checks.

Do not rely only on hiding frontend navigation.

Create protected routes and validate access to all sensitive API endpoints.

---

# 18. INITIAL SEED DATA

The application must not launch with an empty learning environment.

Create realistic initial data.

Seed:

- 8 learning levels.
- At least 5 missions per level.
- At least 3 lesson sections per level.
- Example flowchart templates.
- Python examples.
- JavaScript examples.
- Test cases.
- Expected outputs.
- Hints.
- Explanations.
- Difficulty levels.

Create a demo environment with:

- One demo teacher.
- One demo student.
- One demo class.

Use clearly documented development-only demo credentials. Never seed production passwords or expose credentials in the frontend.

All learning content should be editable by teachers.

---

# 19. TESTING AND QUALITY ASSURANCE

Implement real tests.

## Unit Tests

Test:

- IR validation.
- Node validation.
- Connection validation.
- Python generation.
- JavaScript generation.
- Expression evaluation.
- Condition evaluation.
- Loop execution.
- Code parsing.
- Progress calculations.
- XP calculations.

## Integration Tests

Test:

- Authentication.
- Database operations.
- Mission loading.
- Submission creation.
- Submission grading.
- Student progress updates.
- Teacher assignments.

## End-to-End Tests

Use Playwright.

Test these complete workflows:

1. Student registers and logs in.
2. Student opens Level 1.
3. Student completes a lesson.
4. Student creates a flowchart.
5. Python code is generated.
6. JavaScript code is generated.
7. Student runs the flowchart.
8. Student views execution steps.
9. Student submits a mission.
10. Student receives XP.
11. Teacher views the submission.
12. Teacher assigns a new mission.
13. Student completes the assigned mission.

Ensure the application has no major console errors or broken navigation.

---

# 20. PROJECT STRUCTURE

Use a maintainable modular structure.

Suggested structure:

src/
  app/
    (public)/
    (auth)/
    student/
    teacher/
    admin/
    api/

  components/
    ui/
    layout/
    dashboard/
    flowchart/
    code-editor/
    console/
    debugger/
    learning/
    gamification/
    charts/

  features/
    authentication/
    flowchart/
    code-generation/
    code-parsing/
    execution/
    learning/
    missions/
    submissions/
    analytics/
    gamification/

  lib/
    database/
    firebase/
    validation/
    permissions/
    utilities/

  engine/
    ir/
    validators/
    interpreters/
    generators/
    parsers/
    execution-events/

  hooks/

  types/

  constants/

prisma/
  schema.prisma
  migrations/
  seed.ts

public/
  images/
  icons/

tests/
  unit/
  integration/
  e2e/

docs/
  architecture.md
  database.md
  flowchart-engine.md
  code-generation.md
  execution-engine.md
  deployment.md
  user-guide.md

Adjust the structure if there is a better architectural approach.

---

# 21. DEVELOPMENT RULES

Follow these rules throughout the project.

1. Inspect the existing repository before making changes.
2. If a project already exists, preserve useful code and avoid unnecessary rewrites.
3. Create a clear implementation plan.
4. Build the real application, not a static demonstration.
5. Do not use fake buttons.
6. Do not use placeholder charts when real data is available.
7. Do not hardcode student progress.
8. Do not hardcode mission completion.
9. Use reusable components.
10. Use strict TypeScript.
11. Validate API inputs.
12. Handle loading, empty, error and success states.
13. Add useful error messages.
14. Use database-backed data.
15. Ensure student and teacher permissions.
16. Keep code generation deterministic.
17. Use the shared IR architecture.
18. Write tests for important logic.
19. Document setup and deployment.
20. Keep the project running after every development phase.

When a feature is too complex to implement fully in one phase, implement a working supported subset and document what remains. Never label an incomplete feature as finished.

Do not stop after creating the architecture or documentation. Continue implementing the actual application.

---

# 22. IMPLEMENTATION PHASES

Build in the following order.

## PHASE 0: PROJECT FOUNDATION

- Inspect repository.
- Initialize Next.js if needed.
- Configure TypeScript.
- Configure Tailwind.
- Install dependencies.
- Set up the design system.
- Set up PostgreSQL.
- Set up Prisma.
- Configure Firebase Auth.
- Create initial database schema.
- Create project documentation.

Deliverable: Running application foundation.

## PHASE 1: UI FOUNDATION

- Landing page.
- Authentication.
- Main application layout.
- Navigation.
- Student dashboard.
- Teacher dashboard.
- Responsive design.
- Dark/light mode.

Deliverable: Functional application navigation and authentication.

## PHASE 2: FLOWCHART EDITOR

- React Flow integration.
- Custom nodes.
- Node toolbox.
- Connections.
- Node properties.
- Save/load.
- Validation.
- Undo/redo.
- Import/export.

Deliverable: Students can build and save flowcharts.

## PHASE 3: SHARED LOGIC ENGINE

- Define IR.
- Implement IR validation.
- Implement node conversion.
- Implement flowchart serialization.
- Implement Python generator.
- Implement JavaScript generator.

Deliverable: Working flowchart-to-code conversion.

## PHASE 4: CODE EDITOR AND PARSERS

- Monaco Editor.
- Python parser.
- JavaScript parser.
- Supported AST conversion.
- Code-to-flowchart.
- Error reporting.

Deliverable: Working code-to-flowchart conversion for documented syntax.

## PHASE 5: EXECUTION AND DEBUGGING

- Python execution.
- JavaScript execution.
- Flowchart interpreter.
- Step-by-step debugger.
- Variable inspector.
- Input simulator.
- Console.
- Execution history.

Deliverable: Working visual execution.

## PHASE 6: LEARNING SYSTEM

- Eight levels.
- Lessons.
- Missions.
- Four learning modes.
- Test cases.
- Automatic grading.
- Hints.
- Student progress.

Deliverable: Complete student learning experience.

## PHASE 7: GAMIFICATION

- XP.
- Badges.
- Achievements.
- Streaks.
- Leaderboards.
- Unlockable levels.

Deliverable: Gamified learning experience.

## PHASE 8: TEACHER MANAGEMENT

- Class management.
- Student management.
- Lesson management.
- Mission management.
- Assignments.
- Submissions.
- Feedback.
- Analytics.
- Reports.

Deliverable: Functional teacher platform.

## PHASE 9: QUALITY AND DEPLOYMENT

- Complete tests.
- Fix bugs.
- Optimize performance.
- Improve accessibility.
- Security review.
- Docker configuration.
- Docker Compose.
- PostgreSQL backup instructions.
- Production environment variables.
- Deployment documentation.

Deliverable: Production-ready deployment package.

---

# 23. DEFINITION OF DONE

The project is not complete until all the following essential workflows work:

### Workflow 1: Flowchart to Code

A student can drag nodes, connect them, configure logic, and automatically generate working Python and JavaScript.

### Workflow 2: Code to Flowchart

A student can write supported Python or JavaScript and generate a corresponding flowchart.

### Workflow 3: Visual Execution

A student can execute the flowchart step by step and watch variables and connections change.

### Workflow 4: Learning Missions

A student can complete missions, receive automatic feedback, earn XP, and save progress.

### Workflow 5: Teacher Management

A teacher can create assignments, review student submissions, and monitor class progress.

### Workflow 6: Persistence

Student projects, submissions, learning progress, and teacher-created content remain available after logging out and logging in again.

### Workflow 7: Deployment

The application can be deployed using Docker with PostgreSQL and documented environment configuration.

---

# 24. FINAL INSTRUCTIONS TO CLAUDE

Start by inspecting the existing repository and understanding its current state.

Then:

1. Present the proposed architecture and implementation plan.
2. Identify technical risks and conversion limitations.
3. Initialize or improve the project structure.
4. Implement Phase 0.
5. Continue through the phases in order.
6. Test each phase before moving forward.
7. Update a `PROJECT_PROGRESS.md` file after every completed task.
8. Maintain a `KNOWN_LIMITATIONS.md` file for unsupported features.
9. Maintain a `CHANGELOG.md`.
10. Keep the application runnable throughout development.

Use your engineering judgment when making technical decisions.

Do not ask me to approve every small decision. Make sensible decisions and document them.

If context or time is limited, prioritize a complete working foundation and continue with the next phase rather than generating incomplete implementations across all modules.

**MOST IMPORTANT PRIORITY:**

The Flowchart Editor, Shared Logic Engine, Code Generator, and Visual Execution Engine must work together correctly.

The educational experience must be the heart of CodeFlow.

A student should be able to:

**Read a problem → Think logically → Draw a flowchart → Generate code → Execute the program → Understand the result → Fix mistakes → Complete challenges.**

Build CodeFlow as a real educational programming platform that students can use in classrooms and independently at home.

Let's build CodeFlow!