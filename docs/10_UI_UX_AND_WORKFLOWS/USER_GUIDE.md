# User Guide

## 1. Getting around

- **Home**: what is available today, and the subject roadmap (only DSA is available).
- **DSA Lessons** (`/dsa`): search, filter by level and availability. Each topic card shows its lessons with a status dot: green = **Interactive**, **Covered** (taught inside another lesson, which it links to), hollow = **Planned**.
- **Topic page** (`/dsa/<topic>`): every lesson in order with its status.
- **Lesson page**: curriculum sidebar on the left (a **Contents** drawer on phones), lesson header with **Bookmark** and **Mark complete**, and three tabs.

![DSA catalogue](../17_EVIDENCE/screenshots/02-dsa-catalogue.png)

## 2. Learn tab

Ten sections: definition, why it matters, key concepts, step-by-step working, a link to the visualizer, code and pseudocode, complexity (best/average/worst/space), advantages and limitations, common mistakes, and a link to practice.

![Learn tab](../17_EVIDENCE/screenshots/03-lesson-learn-tab.png)

Above the code section you see a **worked example**: four snapshots of the algorithm on the lesson's example input (start, two middle steps and the end). Under the lesson title, **Before this lesson** links to lessons worth knowing first (for BFS: queues), and **Builds towards** links to lessons that use this one. Sorting lessons also link to the **comparison page**.

## 3. Visualize tab

1. **Input**: type your own values and press **Apply input**, choose a **Preset** (best case, worst case, duplicates…) or press **Random**. Invalid input shows a message explaining what is wrong.
2. **Controls**: ⏮ reset · ◀ step back · ▶/⏸ play/pause · ▶ step forward · ⏭ last step · speed 0.25×–4× · drag the slider to jump to any step.
3. **Keyboard** (click the visualization first): `Space` play/pause, `←`/`→` step, `Home`/`End`.
   - **Predict before you step** (checkbox under the controls): before some steps you are asked what happens next. Pick an answer, see whether you were right, then press **Continue** to watch the step. Play is switched off while this mode is on; your score is shown next to the checkbox.
4. **Read the step**: the step counter, counters (comparisons, swaps…) and a sentence explaining what happened and why.
5. **Code panel**: switch between Pseudocode, Python, C++ and Java. The running line is highlighted and explained under the code. The **Variables** table shows i, j, lo, hi, etc.

| Sorting | Heap sort | BST | BFS |
|---|---|---|---|
| ![](../17_EVIDENCE/screenshots/04-visualize-bubble-sort.png) | ![](../17_EVIDENCE/screenshots/05-visualize-heap-sort.png) | ![](../17_EVIDENCE/screenshots/06-visualize-bst-delete.png) | ![](../17_EVIDENCE/screenshots/07-visualize-bfs.png) |

| Knapsack | Linked-list reversal | Circular queue | Brackets |
|---|---|---|---|
| ![](../17_EVIDENCE/screenshots/08-visualize-knapsack.png) | ![](../17_EVIDENCE/screenshots/09-visualize-linked-list-reversal.png) | ![](../17_EVIDENCE/screenshots/10-visualize-circular-queue.png) | ![](../17_EVIDENCE/screenshots/11-visualize-balanced-brackets-error.png) |

### Input formats

| Lesson type | Example input |
|---|---|
| Arrays / sorting / searching | `5, 1, 4, 2, 8` (commas or spaces; whole numbers −99…99; up to 12) |
| Stack | capacity `4`; operations `push 10, push 20, pop, peek` |
| Queue | `enqueue 5, enqueue 12, dequeue, peek` |
| Linked list | initial `10, 25, 37`; operations `insertHead 5, insertTail 48, search 37, delete 25` |
| BST | build from `50, 30, 70`; operations `search 60, insert 35, delete 30` |
| Graphs | edges `0-1, 0-2, 1-3`; start node `0` |
| Knapsack | weights `1, 3, 4, 5`; values `1, 4, 5, 7`; capacity `7` |

## 4. Practice tab

Questions come one at a time: concept checks, *predict the next step*, *predict the output*, *trace the algorithm* (type numbers) and *find the error* (pick the buggy line). Use **Show hint** if stuck; for *predict the next step* the hint explains the code line you are on. After **Check answer** you see whether you were right and why. At the end you get a score; every answer is saved to your history.

Every Visualize tab also shows the algorithm's **time and extra-space complexity** and how much work *this* input took compared with the formula, for example "comparisons = 10 = n(n−1)/2 = 10 (n = 5)". Change the input and watch the numbers change.

Every session is different: *predict the next step* and *trace* questions use new random inputs, and answer options appear in a new order, so **Practise again** is real practice rather than repeating remembered answers. To check a generated question, open the **Visualize** tab, type the same input and step through.

![Practice](../17_EVIDENCE/screenshots/12-practice-feedback.png)

**Fill in the missing line** questions show the lesson's Python code with one line blanked out. Every wrong option was actually run in the program and changes its result, so if an option looks almost right, look for the small difference.

**Mastery.** A lesson is *mastered* when at least 80 % of its questions are right on your **latest** answer to each, so you can practise until you get there. The lesson header shows "Mastery 3/7" or "Mastered". When you reach mastery, the results screen offers **Mark lesson complete**; marking complete is always your choice.

**Compare sorting algorithms** (`/compare`, linked from every sorting lesson): pick two sorts, type an input or choose a preset, and step both together. The table below shows comparisons, moves and steps for all six sorts on that input. Try *already sorted* and *reversed* inputs: the best algorithm changes.

## 5. Accounts and the dashboard

- Without an account, progress is kept **in this browser** ("guest").
- **Sign up** to keep progress on any device. Your guest progress is merged into the account automatically.
- **Dashboard**: lessons completed, lessons mastered, lessons opened but not completed, practice accuracy, bookmarks, continue-learning link, progress by topic, practice results per lesson and recent activity. Guests also get **Reset progress in this browser** (asks for confirmation; your other tabs update too; it never touches an account).
- **Profile**: change display name or password (this logs out your other devices), reset progress, or delete the account.

### Is my progress saved?

Next to **Bookmark** and **Mark complete** every lesson shows its save state:

| You see | Meaning |
|---|---|
| ✓ **Saved in this browser** | Guest: kept in this browser. All your tabs share it, and changes made in several tabs at the same moment, or just before you reload or close a tab, are all kept |
| ⚠ **Not saved** (guest) | The banner says why: the browser refuses to store data; or another VLP tab is the one saving (browsers without IndexedDB: your changes are saved when that tab closes); or the browser has no safe way to save from several tabs. Changes stay visible until you close the tab. Creating an account always saves them |
| ✓ **Saved to your account** | The server has your latest change for this lesson |
| ⟳ **Saving…** | Being sent right now |
| ⚠ **Not saved yet — will retry** | The server could not be reached. The change is kept on this device and sent automatically (or press **Retry now** in the banner), even if you reload the page |

A banner under the menu appears only when something needs your attention:

- **Not saved yet …** — the server is unreachable; changes are kept and retried.
- **Could not save … The change was undone.** — the server refused a change; the lesson shows what is really saved.
- **Your session has expired** — you have been logged out (for example after 14 days, or after changing your password on another device). Your unsaved changes are kept. Press **Log in again** and they are saved to your account; you return to the same page.
- **This browser is not allowing websites to store data** — guest progress cannot be kept; create an account.

![Dashboard](../17_EVIDENCE/screenshots/14-dashboard-signed-in.png)

## 5a. Writing and running your own code

- **Where:** *Playground* in the top bar (`/playground`); each lesson also has a *Try it* tab.
- **Python** runs in your browser, in a sandbox that can't see your account or use the network.
- **C++ and Java** run on a separate execution server, only if your VLP installation has one and you are signed in. Otherwise the editor says why they are unavailable.
- **The editor:**
  - syntax colours, line numbers, automatic indentation, bracket matching and suggestions;
  - **Tab** indents; to leave the editor with the keyboard, press **Esc**, then **Tab**.
- **Stop:** for Python, Stop ends the program at once. For C++/Java, Stop stops the wait; the server cannot interrupt a program, so it may keep running there until its time limit (a few seconds). It cannot affect your account.
- **Drafts** are saved in this browser only, never on the server. On a shared computer, press *Clear saved drafts*, then confirm.

## 5b. Try it and coding exercises

- **Try it** (a tab in every interactive lesson) opens the lesson's own code in Python, C++ or Java. Run it, change the input or the algorithm, and run it again. *Reset code* brings the original back.
- **Coding exercises** (*Exercises* in the top bar, and at the end of the matching lesson's Practice tab):
  1. Write a complete program in the editor.
  2. Press *Check my solution*. It runs your program on every test: the examples you can see, plus more that are revealed after checking.
  3. Each failing test shows its input, the expected output and yours.
  4. Hints come one at a time; using one is recorded with your answer.
- **Results:** they are saved with your progress and count towards the lesson's mastery.
- **Practice check, not an exam:** the checks happen in your browser.

## 6. Phones and tablets

The layout adapts: the menu becomes a ☰ button, the curriculum opens from **Contents**, and the code panel moves below the visualization.

Keyboard and screen-reader users: **Contents** opens the curriculum as a dialog. Focus moves to its **Close** button, Tab and Shift+Tab stay inside it, and the page behind cannot be reached until it closes. **Escape**, the close button or a tap outside closes it and returns focus to **Contents**.

| Visualizer on a phone | Contents drawer |
|---|---|
| ![](../17_EVIDENCE/screenshots/15-mobile-visualize.png) | ![](../17_EVIDENCE/screenshots/16-mobile-contents-drawer.png) |

## 7. Covered and planned lessons

**Covered** subtopics are taught inside another lesson (for example *Height & Depth* inside *Binary Trees*); the page links straight to it. **Planned** lessons only show what is available in the same topic (some have a free-play sandbox). Neither can be marked complete. Since version 4.26.0 every DSA subtopic is interactive or covered, so the planned view only matters for future subjects.

(The original prototype's "reading" lessons — explanation, code and a quiz without a visualization — were all converted into full interactive lessons in DSA batches 3b–3c. Answers you gave to their old quizzes stay in your history but do not count towards the new lessons' mastery.)

![Planned lesson](../17_EVIDENCE/screenshots/13-planned-lesson-honest-label.png)
