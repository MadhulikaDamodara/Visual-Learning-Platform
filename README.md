# VisualCS — DSA Mastery Platform

> Learn every DSA concept by **watching it work** — interactive simulations, live code execution (C++/Java/Python), complexity analysis, and quizzes.

---

## 🚀 Quick Start

### Requirements
- [Node.js](https://nodejs.org/) version 18 or above
- npm (comes with Node.js)

### Run locally

```bash
# 1. Install dependencies
npm install

# 2. Start dev server (opens at http://localhost:5173)
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview
```

> ⚡ **Powered by Vite** — starts in under 1 second, hot reload is instant.

---

## 📁 Project Structure

```
visualcs/
├── index.html              ← Vite entry point
├── vite.config.js          ← Vite configuration
├── package.json
└── src/
    ├── main.jsx            ← React entry
    ├── App.jsx             ← Router + layout
    ├── index.css           ← Global styles
    │
    ├── components/
    │   ├── Navbar.jsx          ← Top navigation
    │   ├── Sidebar.jsx         ← Full curriculum sidebar with progress
    │   ├── CodeEditor.jsx      ← Language switcher + Piston API runner
    │   ├── ComplexityTable.jsx ← Color-coded complexity table
    │   ├── Quiz.jsx            ← Scored quiz with explanations
    │   └── SimulationPanel.jsx ← All interactive simulations
    │
    ├── data/
    │   ├── index.js        ← Master curriculum (all 100+ topics)
    │   ├── curriculum.js   ← Beginner topics with full content
    │   ├── remainingTopics.js ← Intermediate → Competitive topics
    │   └── content.js      ← Full content DB (explanation/code/quiz)
    │
    ├── hooks/
    │   ├── useCodeRunner.js  ← Piston API integration
    │   └── useProgress.js    ← localStorage progress tracking
    │
    └── pages/
        ├── Home.jsx          ← Landing page
        ├── DSAHome.jsx       ← Topic grid with search + filter
        ├── TopicPage.jsx     ← Subtopic list for a topic
        └── SubtopicPage.jsx  ← Full subtopic page (all 6 sections)
```

---

## 📚 Features

| Feature | Details |
|---------|---------|
| 🎬 Simulations | Array, Stack, Queue, Linked List, Sorting, Searching, BST, Hashing |
| 💻 Live Code | C++, Java, Python — edit and run in browser via Piston API |
| ⏱️ Complexity | Color-coded Big O tables for every operation |
| 🧠 Quiz | Per-subtopic scored quizzes with detailed explanations |
| 📈 Progress | Mark topics complete — saved to localStorage |
| 🔍 Search | Search across all 100+ topics instantly |

---

## 🗺️ Curriculum

### 🟢 Beginner
Arrays, Strings, Linked Lists, Stack, Queue, Hashing, Recursion, Sorting, Searching

### 🔵 Intermediate
Trees, Heap, Trie, Graphs, Greedy, Divide & Conquer, Dynamic Programming, Bit Manipulation

### 🟣 Advanced
Graph Algorithms (Dijkstra, Bellman-Ford, MST, SCC), Advanced Trees (Segment Tree, Fenwick), String Algorithms (KMP, Z-Algorithm), Computational Geometry, Advanced DP

### 🔴 Competitive
Network Flow, Graph Matching, NP-Complete, Advanced Data Structures, Advanced Techniques

---

## ⚙️ Code Execution

Uses the **[Piston API](https://github.com/engineer-man/piston)** — free, open-source, no API key needed.

Supported languages: C++ (GCC 10.2), Java 15, Python 3.10

---

## 🔧 Adding Content

To add content for a subtopic, open `src/data/content.js` and add an entry:

```js
'topicId/subtopicId': {
  explanation: `## Your Title\nYour explanation here...`,
  complexity: [
    { op: 'Operation', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
  ],
  realWorld: ['Use case 1', 'Use case 2'],
  keyPoints: ['Key point 1', 'Key point 2'],
  quiz: [
    { q: 'Question?', opts: ['A','B','C','D'], ans: 0, exp: 'Explanation.' }
  ],
  codes: {
    cpp: `// C++ code here`,
    java: `// Java code here`,
    python: `# Python code here`,
  },
},
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a branch: `git checkout -b feature/add-graph-simulation`
3. Add your changes
4. Commit: `git commit -m "Add: Dijkstra simulation"`
5. Push and open a Pull Request

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

Built with ❤️ using React + Vite
