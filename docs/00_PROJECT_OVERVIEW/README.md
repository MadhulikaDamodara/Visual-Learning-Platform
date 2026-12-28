# Project Overview

## Problem statement

Students often learn algorithms from textbooks, static diagrams and long videos. They can memorise code without understanding *why* each step happens or how input changes behaviour. Existing animation sites usually show a fixed animation. You cannot step backwards, use your own data, see which line of code is running, or check your understanding immediately.

## Goal

A learning environment where a student can **learn** a concept, **watch the real algorithm run** on their own input one step at a time (forwards and backwards), **see the code line and variables** for every step, and **practise** with immediate feedback, with progress saved across sessions and devices.

## Users

- **Primary:** undergraduate Computer Science / IT students learning DSA.
- **Secondary:** self-learners and instructors demonstrating algorithms in class.

## Scope of Stage 1 (delivered)

- 22 complete interactive DSA lessons (sorting, searching, arrays, stack, queue, linked list, trees, graphs, dynamic programming).
- 9 reading lessons carried over from the original prototype (2 more were rebuilt as interactive lessons in Batch 4).
- A reusable step-recording visualization engine with synchronized code in 4 forms (pseudocode, Python, C++, Java).
- 204 practice questions of six types in the interactive lessons (plus 27 in the reading lessons), freshly randomised every session.
- Learning aids (Batch 5): worked examples and prerequisite links, predict-before-you-step mode, a sorting comparison page, and mastery tracked separately from completion.
- Accounts, a personal dashboard, progress, bookmarks, practice history and activity, with guest mode.
- Responsive, keyboard-accessible UI; automated test suites; complete documentation.

## Out of scope (future stages)

The remaining 101 DSA subtopics, other subjects (DBMS, OS, Networks, Maths, AI/ML), the AI tutor, teacher/classroom features and production hosting. See the [roadmap in the final report](../16_PROJECT_EVALUATION/FINAL_PROJECT_COMPLETION_REPORT.md#9-roadmap-next-stages).

## Success criteria and status

| Criterion | Status |
|---|---|
| A student can register, log in and keep progress across devices | ✅ verified (E2E two-device test) |
| Visualizations run the real algorithm with step forward/back, play/pause, speed and custom input | ✅ verified for all 30 lessons |
| Code is synchronized with every step | ✅ verified (marker consistency tests, E2E) |
| Practice gives feedback, hints and records attempts | ✅ verified |
| No dead links, fake statistics or misleading placeholders | ✅ honest catalogue statuses; counts computed from data |
| Responsive and accessible | ✅ automated checks (2 viewports + axe on 11 pages); no manual screen-reader test |
| Tested and documented | ✅ 770 automated tests (after Batch 5: 619 Vitest, 88 pytest, 63 Playwright) + 117 compiled listings; this documentation set |

## Key screenshots

| | |
|---|---|
| ![Home](../17_EVIDENCE/screenshots/01-home.png) | ![Bubble sort](../17_EVIDENCE/screenshots/04-visualize-bubble-sort.png) |
| ![BST delete](../17_EVIDENCE/screenshots/06-visualize-bst-delete.png) | ![Dashboard](../17_EVIDENCE/screenshots/14-dashboard-signed-in.png) |
