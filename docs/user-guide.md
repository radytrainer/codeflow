# User guide

## Students

### Getting started

You can play all of level 1 without an account: open **Missions** on the home page. Your progress stays in that browser. When you log in, CodeFlow asks whether to add it to your account, and you then receive the XP. Level 2 and higher need an account.

You can also draw flowcharts and write code without an account: open **Draw** or **Code** in the top menu. **Save** keeps the project in that browser. After login, choose **Open** in the workspace and save the project to keep it in your account.

Create an account, then join your class with the code from your teacher. You can also learn without a class.

**Learning path** shows eight levels. The next level opens when you have finished enough of the current one (60 % unless your school changed it).

The menu on the left shows your level, XP and streak. The round yellow button makes it small, which leaves more room for your work.

### Khmer or English

CodeFlow opens in Khmer if your browser is set to Khmer, otherwise in English. Press **ខ្មែរ** or **English** in the menu to change it at any time. The choice is remembered in this browser. Programming words appear in Khmer with the English word beside them. Code and program output stay in English.

### Drawing a flowchart

1. Open **Flowchart workspace**, or a flowchart mission.
2. Click a block on the left to add it after the selected block, or drag it onto the canvas.
3. Click a block to change its text or values on the right.
4. To connect two blocks, drag from the dot at the bottom of one to the top of the next. A Decision needs a TRUE and a FALSE line. The last block in a loop goes back to the loop.
5. Red marks show what still needs attention.

The Python and JavaScript code changes as you draw.

| Keys | Action |
| --- | --- |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+D | Duplicate the selected blocks |
| Delete | Remove the selected blocks or line |
| Esc | Leave full screen |

### Full screen

Click **Full screen** at the top right for the largest drawing area. The buttons in the top bar show or hide the blocks, the console and the code. In a mission, the problem stays visible in a card that you can fold away.

### Watching a program run

- **Run** plays the program, and the active block lights up. Change the speed at any time.
- **Next step** and **Previous step** move one step at a time. A popup beside the block explains what happened, and the boxes above the flowchart show every variable. A changed variable turns yellow and shows its old and new value. The speech bubble button hides the popups.
- **Console** shows the output and asks for input. **History** explains each step.
- **Prepared input** lets you write answers in advance, one per line.

### Writing code

**Code workspace** has a Python and JavaScript editor. **Run** executes the real language in your browser. You can also turn the code into a flowchart. If something cannot be drawn, the message names the line and the reason. Press **Ctrl + Enter** to run and **Ctrl + S** to save. **Tab** accepts a suggestion. Drag the borders between the panels to resize them. When you switch the language, the code is translated if possible.

### Missions

The **Missions** page is a map. Each level is a world, and the road leads from mission to mission. The pin with your initial shows where to play next. The shape of a stop tells you the type of mission, and a crown marks a challenge. **Show list** gives a plain list with filters.

You can earn three stars per mission: one for passing, one for a score of 100 %, and one for passing without hints.

| Mode | Your task |
| --- | --- |
| Build | Solve the problem with a flowchart |
| Code | Solve it in Python or JavaScript |
| Predict | Read a program and say what it will do |
| Debug | Find and repair the mistake |

**Submit** checks your work with several tests, some of them hidden. You can try as often as you like. Hints appear one at a time, and solving a mission without them gives extra XP.

### XP, streaks and achievements

| For | XP |
| --- | --- |
| Lesson completed | 20 |
| Mission completed | 50 |
| All tests passed | 30 |
| Solved without hints | 20 |
| Challenge completed | 100 |
| Perfect assessment | 150 |

Each reward counts once. Three daily goals give a little more. Your streak grows on each day you finish something; days change at midnight UTC. You can hide yourself from the leaderboard in Settings.

## Teachers

**Tools** in the menu has the same flowchart and code workspaces that students use. Projects are saved in your account.

An administrator gives you the Teacher role.

- **Classes:** create a class and share its join code.
- **Assignments:** give a mission to a class or one student, with a due date and instructions.
- **Submissions:** see every attempt, the test results and the code. Write feedback, and ask for a revision if needed.
- **Students and Analytics:** progress, success rate, time and hints. Yellow labels show who may need support, and why.
- **Reports:** download a CSV file for a spreadsheet.
- **Lessons and Missions:** write your own. For a mission you write the solution, and CodeFlow calculates the expected test output from it.

Lessons and missions are shared by everyone in a course, so a change affects all classes. Work that students have already started cannot be deleted. Unpublish it instead.

## Administrators

- **Users and roles:** change roles and disable accounts. Both take effect immediately.
- **Courses and Content:** manage courses and published material.
- **System settings:** open or close registration, set how much of a level opens the next one, and switch the AI tutor on or off.

[deployment.md](deployment.md) explains how to create the first administrator.
