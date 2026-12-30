# Changelog

## Unreleased

- Deployment on AWS: one command creates a server and another publishes the app, with HTTPS and nightly backups. See DEPLOY.md.
- Khmer and English: all public and student pages, the whole course, step explanations and error messages. The browser's language is used first, and a button in the menu changes it. Teacher and administrator pages stay in English.
- Visitors see the mission map and can play all of level 1 without an account. Their progress can be added to an account after login.
- The flowchart and code workspaces are open without an account (**Draw** and **Code** in the top menu). Visitors save projects in the browser and can store them in an account after login. Teachers and administrators have both workspaces in their menu.
- Pages load in advance only when a link is pointed at, focused or touched. This removes most background requests.
- Fixed: navigating and refreshing at the same moment after saving, deleting or adding earlier progress
- Dashboard, learning path and challenges redesigned in the style of the mission map: a scene from the current world, a road through all levels with their lessons, and crowns to win
- Learning modes, progress, achievements, profile and leaderboard redesigned: a moving picture per mode, skill gauges with a suggestion for what to practise, a trophy cabinet, a player card and a podium
- Features, How it works, Learning paths and About redesigned in the same style, and the top menu shows the current page
- Login, registration and password pages redesigned with a flowchart that follows the form, a button to show the password and a length meter
- Assignments redesigned as a board with time left, the level of each mission and what is passed. Settings redesigned with picture cards; language, appearance and leaderboard are saved as soon as they are chosen
- Running a flowchart step by step now explains every step in a popup beside the block, with the real values, and shows the variables in boxes that light up when they change. Slow and Normal speed leave time to read.
- Code editor made smoother: typing no longer waits for the page, the last flowchart stays while a line is half written, answers appear in the console where they were typed, and Python starts in the background
- Code editor: suggestions for Python, Ctrl + Enter to run, Ctrl + S to save, panels that can be resized or hidden, and code that is translated when the language is switched
- Achievements page redesigned: every medal has its own landscape, fills with colour as you get closer and links to the next lesson or mission that counts for it
- Pages that open from the map redesigned: lessons and missions keep the landscape of their world and show the road through the level, and a lesson is drawn as a flowchart that fills in as questions are answered
- New header on the mission map: the current world, the next stop, stars and the key in one place, and level buttons with names
- New side menu with a player card, sliding highlight, coloured icons and a small icon-only mode
- Soft page transitions, and wider pages on large screens
- Missions page redesigned as a game map with a world per level, stars and a next-mission marker. The list with filters is still available.

## 1.0.0 (29 December 2026)

First version.

### Learning
- Eight levels with lessons, quizzes, examples and missions
- Build, Code, Predict and Debug modes, challenges and assessments
- XP, player levels, streaks, daily goals, achievements and leaderboard

### Flowcharts and code
- Editor with 14 block types, undo and redo, auto-arrange, validation, and JSON, PNG and SVG export
- Full screen editor with panels that can be hidden, for flowcharts and for code
- Live Python and JavaScript from a flowchart, and flowcharts from Python and JavaScript
- Visual debugger with play, pause, step forward and back, variables and history
- Real Python and JavaScript in the browser

### Teaching and administration
- Classes with join codes, assignments, submissions, feedback, analytics and CSV reports
- Lesson and mission editors
- User roles, courses, published content and system settings

### Platform
- Local accounts or Firebase Authentication
- Optional AI tutor, with a built-in tutor as the default
- PostgreSQL with migrations and seed data
- Docker files and documentation
