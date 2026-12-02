# DSTL Visualizer

An interactive step-by-step web workbench for **Discrete Structures & Theory of Logic (DSTL)**. Built as a modular React + TypeScript application, it visualizes 16 core discrete mathematics topics across five university syllabus units with live diagram editing, matrix inspection, step playback, SVG/PNG export, and exam-style written answer generation.

---

## Syllabus Coverage (16 Modules Across 2 Sections)

### Section I — Discrete Structures & Theory of Logic (DSTL · 11 Modules)

#### Unit 01 — Sets, Relations & Lattices
- **Relations: Properties & Warshall Closure**: Interactive binary matrix editor (`0/1` click-to-toggle, Identity/Chain templates), step-by-step reflexive, symmetric, antisymmetric, and transitive checks, plus Warshall’s transitive closure algorithm.
- **POSET, Hasse Diagram & Lattices**: Divisibility (`a | b`) and power-set (`a ⊆ b`) Hasse diagrams with draggable nodes, minimal/maximal/least/greatest elements, LUB/GLB lattice verification, complements, modularity, and distributivity checks.
- **Inclusion–Exclusion Principle**: 2-set and 3-set Venn diagrams with region counts and step-by-step alternating sum highlights.

#### Unit 02 — Functions & Boolean Algebra
- **Functions: One-One & Onto Mapping**: Domain-to-codomain arrow diagrams validating well-definedness, injectivity, surjectivity, and bijectivity.
- **Karnaugh Map (K-Map) Simplification**: Interactive 2-, 3-, 4-, and 5-variable Gray-code K-maps where cells can be clicked directly to toggle minterms alongside animated prime implicant grouping.

#### Unit 03 — Propositional Logic
- **Truth Table Builder**: Recursive-descent propositional parser (`¬`, `∧`, `∨`, `→`, `↔`) with staggered column reveal and tautology/contingency/contradiction classification.
- **CNF & DNF Normal Forms**: Algebraic step-by-step transformation (implication elimination, De Morgan’s laws, distribution, absorption) verified against canonical truth-table minterms/maxterms.

#### Unit 04 — Algebraic Structures
- **Groups, Subgroups & Lagrange Cosets**: Modular arithmetic Cayley tables for $\mathbb{Z}_n (+)$ and $U(n) (\times)$ with hover crosshairs, identity/inverse detection, element orders, cyclic generators, subgroups, and left coset partitions.

#### Unit 05 — Combinatorics & Graph Theory
- **Linear Recurrence Relations**: Order-1 and order-2 solver ($a(n) = c_1 a(n-1) + c_2 a(n-2) + k \cdot r^n$) covering distinct real, repeated, complex, and resonant roots with an empirical verification table.
- **Pigeonhole Principle**: Step-by-step balanced distribution across containers illustrating the $\lceil n/k \rceil$ bound.
- **Graph Colouring, Bipartite & Euler Paths**: Welch–Powell greedy colouring, 2-colour BFS bipartite check with odd-cycle detection, and Hierholzer’s Euler path/circuit walk.

---

### Section II — Data Structures & Graph Algorithms (DS · 5 Modules)

#### DS · Trees & Balancing Algorithms
- **BST & AVL Tree Rotations**: Animated insertion search paths (up to 35 nodes), balance factor badges, and smooth LL, RR, LR, and RL rotation transitions.
- **Binary Tree Traversals**: Animated Euler-tour walker (up to 31 nodes) demonstrating Preorder, Inorder, and Postorder sequences.

#### DS · Graph Traversals & Shortest Paths
- **Graph Traversal (BFS & DFS)**: Visual graph canvas editor (add/move/delete vertices & edges), live Queue/Stack state, spanning tree highlights, and animated traversal token.
- **Dijkstra, Kruskal & Prim Algorithms**: Interactive weighted graph canvas with inline weight editing, edge relaxation distances, cycle rejection, and MST construction.
- **Floyd–Warshall All-Pairs Shortest Paths**: Interactive directed weighted graph editor paired with live $D^{(k)}$ matrix updates and negative-cycle detection.

---

## Key Features

- **Two-Zone Responsive Layout**: Built with CSS Grid and Flexbox (`lg:grid-cols-[360px_minmax(0,1fr)]`) for desktop ergonomics and clean mobile stacking.
- **Direct Manipulation**: Click matrix cells in Relations and K-Maps, drag vertices on Hasse and graph canvases, and add/edit/delete nodes and weighted edges directly on the SVG stage.
- **Deterministic Playback Engine**: First / Prev / Play / Pause / Next / Last controls, speed selector (`0.5×`, `1×`, `2×`), range scrubber, and keyboard shortcuts (`←`, `→`, `Space`).
- **Light & Dark Themes**: Accessible high-contrast palette persisted in `localStorage`.
- **Export & Exam Notes**: One-click standalone `.svg` download, `2×` resolution `.png` raster export, and formatted **Exam Answer** modal (`Given`, `Method`, `Steps`, `Final Answer`) ready to copy.

---

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4 + custom CSS design tokens
- **Icons**: Lucide React

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start local development server (http://localhost:3000)
npm run dev

# 3. Type-check and build for production
npm run lint
npm run build
```

---

## Project Structure

```text
├── .github/workflows/
│   └── deploy.yml                  # Automated GitHub Pages deployment
├── index.html                      # Entry HTML & typography links
├── vite.config.ts                  # Vite config (base: './' for static hosting)
├── src/
│   ├── App.tsx                     # Root app shell, hash routing, theme state
│   ├── index.css                   # Theme variables, dot-grid & table styling
│   ├── types/dstl.ts               # Shared TypeScript interfaces
│   ├── data/modules.ts             # Syllabus units & 16 module definitions
│   ├── hooks/useStepPlayer.ts      # Step playback timer & speed hook
│   ├── utils/
│   │   ├── export.ts               # SVG & 2x PNG export helpers
│   │   ├── graphParser.ts          # Undirected & weighted edge parsers
│   │   ├── logicParser.ts          # Propositional AST parser & CNF/DNF engine
│   │   └── mathFormat.ts           # Fraction & infinity formatters
│   ├── components/
│   │   ├── AnimatedTreeSvg.tsx     # Smoothly morphed SVG tree renderer
│   │   ├── ExamModal.tsx           # Formatted exam answer copy dialog
│   │   ├── Header.tsx              # Sticky navigation & theme toggle
│   │   ├── HomeView.tsx            # Searchable syllabus grid
│   │   ├── InteractiveGraphCanvas.tsx # Draggable & editable graph SVG stage
│   │   ├── ModuleFrame.tsx         # Shared two-zone workbench layout
│   │   └── PlaybackBar.tsx         # Step narration, scrubber & shortcuts
│   └── modules/
│       ├── unit1/                  # Relations, POSET/Lattice, Inclusion-Exclusion
│       ├── unit2/                  # Functions, K-Map
│       ├── unit3/                  # Truth Table, CNF/DNF
│       ├── unit4/                  # Groups & Lagrange Cosets
│       └── unit5/                  # Recurrence, Pigeonhole, AVL/BST, Traversals, Graphs, Floyd-Warshall
└── README.md
```

---

## Deploying Live on GitHub Pages

This project includes a pre-configured GitHub Actions workflow (`.github/workflows/deploy.yml`) and uses relative asset paths (`base: './'` in `vite.config.ts`), so it deploys cleanly to `https://<your-username>.github.io/<repo-name>/` with zero manual path edits.

### Step-by-Step Deployment

1. **Create a GitHub repository** (for example, `dstl-visualizer`).
2. **Push your project to the `main` branch**:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: DSTL Visualizer"
   git branch -M main
   git remote add origin https://github.com/<your-username>/dstl-visualizer.git
   git push -u origin main
   ```
3. **Enable GitHub Pages via GitHub Actions**:
   - Open your repository on GitHub.
   - Go to **Settings → Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
4. **Wait ~1 minute**:
   - Check the **Actions** tab; the **Deploy to GitHub Pages** workflow will run `npm ci` and `npm run build` and publish `dist/` automatically.
   - Once complete, your live URL will appear in **Settings → Pages** and in the workflow summary.

Every future `git push` to `main` automatically rebuilds and updates the live site.
