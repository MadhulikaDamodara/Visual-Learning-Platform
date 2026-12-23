/**
 * Legacy "reading" lessons carried over from the original prototype
 * (previously split across content.js, curriculum.js and remainingTopics.js).
 * They have an explanation, complexity table, code and a short quiz, but no
 * step-recorded visualization yet. Shown in the UI with a "Reading" badge.
 * Generated once by a migration script; edit freely.
 */
const LEGACY_CONTENT = {
  "strings/string-operations": {
    explanation: `A **String** is a sequence of characters. In memory, strings are stored as arrays of characters with a null terminator (\`'\\0'\`) in C/C++, or as objects in Java/Python.

**Common String Operations:**

| Operation | Description | Complexity |
|-----------|-------------|------------|
| Length | Count characters | O(n) or O(1) cached |
| Concatenation | Join two strings | O(n+m) |
| Substring | Extract portion | O(k) |
| Comparison | Compare lexicographically | O(min(n,m)) |
| Search | Find substring | O(n×m) naive |
| Reverse | Flip characters | O(n) |

**String Immutability:**
- **Java/Python:** Strings are immutable — every modification creates a new string
- **C++:** std::string is mutable — modification in place
- Use **StringBuilder (Java)** or **list + join (Python)** for repeated concatenation to avoid O(n²)

**ASCII Values:** 'A'=65, 'a'=97, '0'=48. Useful for character arithmetic.`,
    complexity: [
      {
        op: "Access char at index",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(1)",
        space: "O(1)"
      },
      {
        op: "Length",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Concatenation",
        best: "O(n)",
        avg: "O(n+m)",
        worst: "O(n+m)",
        space: "O(n+m)"
      },
      {
        op: "Substring",
        best: "O(1)",
        avg: "O(k)",
        worst: "O(k)",
        space: "O(k)"
      },
      {
        op: "Reverse",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Text editors",
      "URL parsing",
      "JSON/XML processing",
      "Password validation",
      "Search engines"
    ],
    keyPoints: [
      "Strings are char arrays under the hood",
      "Immutable in Java/Python — creates new string on change",
      "Use StringBuilder for O(n) concatenation in loops",
      "ASCII: A=65, a=97, 0=48"
    ],
    quiz: [
      {
        q: "Why is repeated string concatenation in Java O(n²)?",
        opts: [
          "Java is slow",
          "Each + creates a new string object, copying all previous chars",
          "Memory is limited",
          "Strings are sorted"
        ],
        ans: 1,
        exp: "Java strings are immutable. Each concatenation creates a new string, copying all existing characters. n concatenations = O(1+2+...+n) = O(n²). Use StringBuilder!"
      },
      {
        q: "Strings in Python and Java are immutable. What does s + t do?",
        opts: [
          "Creates a new string; s and t are unchanged",
          "Appends t to s in place",
          "Changes t",
          "Raises an error"
        ],
        ans: 0,
        exp: "Immutable strings are never changed; concatenation builds a new string."
      },
      {
        q: "Building a string of n characters with s = s + c in a loop costs, in the naive model…",
        opts: [
          "O(n²) — each concatenation copies the string so far",
          "O(n)",
          "O(log n)",
          "O(1)"
        ],
        ans: 0,
        exp: "Copying 1 + 2 + … + n characters is O(n²). Collect the pieces in a list and join them once (or use StringBuilder) for O(n)."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    string s = "Hello, World!";
    
    // Basic operations
    cout << "String: " << s << endl;
    cout << "Length: " << s.length() << endl;
    cout << "First char: " << s[0] << endl;
    cout << "Last char: " << s.back() << endl;
    
    // Substring
    cout << "Substring(7,5): " << s.substr(7, 5) << endl;
    
    // Search
    int pos = s.find("World");
    cout << "'World' at index: " << pos << endl;
    
    // Modify
    s[0] = 'h';   // strings are mutable in C++
    cout << "Modified: " << s << endl;
    
    // Reverse
    string rev = s;
    reverse(rev.begin(), rev.end());
    cout << "Reversed: " << rev << endl;
    
    // Concatenation
    string a = "Hello", b = " World";
    string c = a + b;
    cout << "Concatenated: " << c << endl;
    
    // ASCII operations
    char ch = 'A';
    cout << "ASCII of 'A': " << (int)ch << endl;
    cout << "Lowercase: " << (char)(ch + 32) << endl;
    
    // Character type checks
    for (char x : "Hello123!") {
        if (isalpha(x)) cout << x << " is alpha" << endl;
        else if (isdigit(x)) cout << x << " is digit" << endl;
    }
    return 0;
}`,
      java: `public class StringOps {
    public static void main(String[] args) {
        String s = "Hello, World!";
        
        System.out.println("Length: " + s.length());
        System.out.println("charAt(0): " + s.charAt(0));
        System.out.println("substring(7,12): " + s.substring(7, 12));
        System.out.println("indexOf('World'): " + s.indexOf("World"));
        System.out.println("toUpperCase: " + s.toUpperCase());
        System.out.println("contains 'World': " + s.contains("World"));
        System.out.println("replace: " + s.replace("World", "Java"));
        System.out.println("split by ',': " + java.util.Arrays.toString(s.split(",")));
        
        // StringBuilder for efficient concatenation
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 5; i++) sb.append("Hello");  // O(n) total
        System.out.println("StringBuilder: " + sb.toString().substring(0,10));
        
        // Char operations
        char ch = 'A';
        System.out.println("ASCII of A: " + (int)ch);
        System.out.println("Lower: " + Character.toLowerCase(ch));
        System.out.println("Is letter: " + Character.isLetter(ch));
        
        // Reverse
        String rev = new StringBuilder(s).reverse().toString();
        System.out.println("Reversed: " + rev);
    }
}`,
      python: `s = "Hello, World!"

# Basic operations
print(f"Length: {len(s)}")
print(f"First char: {s[0]}, Last: {s[-1]}")
print(f"Substring [7:12]: {s[7:12]}")
print(f"Find 'World': {s.find('World')}")
print(f"Upper: {s.upper()}, Lower: {s.lower()}")
print(f"Replace: {s.replace('World', 'Python')}")
print(f"Split: {s.split(',')}")
print(f"Strip spaces: {'  hello  '.strip()}")
print(f"Starts with Hello: {s.startswith('Hello')}")

# Reverse
rev = s[::-1]
print(f"Reversed: {rev}")

# ASCII operations  
print(f"ord('A') = {ord('A')}")
print(f"chr(65) = {chr(65)}")
print(f"'a' to upper: {chr(ord('a') - 32)}")

# Efficient string building
parts = []
for i in range(5):
    parts.append("Hello")
result = "".join(parts)  # O(n) total
print(f"Joined: {result[:10]}...")

# String methods
print(f"Is alpha: {'hello'.isalpha()}")
print(f"Is digit: {'123'.isdigit()}")
print(f"Count 'l': {s.count('l')}")`
    }
  },
  "trees/binary-tree": {
    explanation: `A **Binary Tree** is a hierarchical structure where each node has at most **2 children**: left and right.

**Terminology:**
- **Root:** Topmost node (no parent)
- **Leaf:** Node with no children
- **Height:** Longest path from root to any leaf
- **Depth:** Distance from root to a node
- **Level:** Depth + 1

**Types of Binary Trees:**
1. **Full:** Every node has 0 or 2 children
2. **Complete:** All levels filled except possibly last (filled left to right)
3. **Perfect:** All internal nodes have 2 children, all leaves at same level
4. **Balanced:** Height is O(log n) — AVL, Red-Black
5. **Degenerate/Skewed:** Every node has only one child (like linked list)

**Tree Traversals:**
- **Inorder (LNR):** Left → Node → Right
- **Preorder (NLR):** Node → Left → Right
- **Postorder (LRN):** Left → Right → Node
- **Level Order (BFS):** Level by level using queue`,
    complexity: [
      {
        op: "Access (BST)",
        best: "O(log n)",
        avg: "O(log n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Traversal",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(h)"
      },
      {
        op: "Height",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(h)"
      },
      {
        op: "Space (n nodes)",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(n)"
      }
    ],
    realWorld: [
      "File system directories",
      "HTML DOM",
      "Database B-trees",
      "Decision trees in ML",
      "XML/JSON parsing"
    ],
    keyPoints: [
      "At most 2 children per node",
      "Height = log n for balanced, n for skewed",
      "Inorder of BST = sorted array",
      "Level order uses BFS with queue"
    ],
    quiz: [
      {
        q: "What traversal gives sorted output for a BST?",
        opts: [
          "Preorder",
          "Postorder",
          "Inorder",
          "Level order"
        ],
        ans: 2,
        exp: "Inorder traversal (Left→Root→Right) visits nodes in ascending order for any BST. This is a fundamental BST property."
      },
      {
        q: "With height counted in levels (a single node has height 1, as in the listing), at most how many nodes does a binary tree of height h have?",
        opts: [
          "2^h − 1",
          "2h",
          "h²",
          "2^(h + 1)"
        ],
        ans: 0,
        exp: "Level k holds at most 2^(k−1) nodes; 1 + 2 + … + 2^(h−1) = 2^h − 1."
      },
      {
        q: "Which traversal visits the nodes level by level, left to right?",
        opts: [
          "Level order, using a queue",
          "Inorder",
          "Preorder",
          "Postorder"
        ],
        ans: 0,
        exp: "A queue processes nodes in the order they are discovered, one level at a time."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <queue>
using namespace std;
struct Node { int val; Node *left, *right; Node(int v):val(v),left(nullptr),right(nullptr){} };
void inorder(Node* r){if(!r)return;inorder(r->left);cout<<r->val<<" ";inorder(r->right);}
void preorder(Node* r){if(!r)return;cout<<r->val<<" ";preorder(r->left);preorder(r->right);}
void postorder(Node* r){if(!r)return;postorder(r->left);postorder(r->right);cout<<r->val<<" ";}
void levelorder(Node* root){
    if(!root)return;
    queue<Node*> q; q.push(root);
    while(!q.empty()){
        Node* n=q.front();q.pop();
        cout<<n->val<<" ";
        if(n->left)q.push(n->left);
        if(n->right)q.push(n->right);
    }
}
int height(Node* r){if(!r)return 0;return 1+max(height(r->left),height(r->right));}
int main(){
    Node* root=new Node(1);
    root->left=new Node(2);root->right=new Node(3);
    root->left->left=new Node(4);root->left->right=new Node(5);
    cout<<"Inorder: ";inorder(root);cout<<endl;
    cout<<"Preorder: ";preorder(root);cout<<endl;
    cout<<"Postorder: ";postorder(root);cout<<endl;
    cout<<"Level order: ";levelorder(root);cout<<endl;
    cout<<"Height: "<<height(root)<<endl;
    return 0;
}`,
      java: `import java.util.*;
public class BinaryTree {
    static class Node {
        int val;
        Node left, right;
        Node(int v) { val = v; }
    }

    static void inorder(Node r) {
        if (r == null) return;
        inorder(r.left);
        System.out.print(r.val + " ");
        inorder(r.right);
    }

    static void levelOrder(Node root) {
        if (root == null) return;
        Queue<Node> q = new LinkedList<>();
        q.offer(root);
        while (!q.isEmpty()) {
            Node n = q.poll();
            System.out.print(n.val + " ");
            if (n.left != null) q.offer(n.left);
            if (n.right != null) q.offer(n.right);
        }
    }

    static int height(Node r) {
        return r == null ? 0 : 1 + Math.max(height(r.left), height(r.right));
    }

    public static void main(String[] args) {
        Node root = new Node(1);
        root.left = new Node(2);
        root.right = new Node(3);
        root.left.left = new Node(4);
        root.left.right = new Node(5);
        System.out.print("Inorder: ");
        inorder(root);
        System.out.println();
        System.out.print("Level order: ");
        levelOrder(root);
        System.out.println();
        System.out.println("Height: " + height(root));
    }
}`,
      python: `from collections import deque
class Node:
    def __init__(self, val): self.val=val; self.left=None; self.right=None

def inorder(root):
    if not root: return []
    return inorder(root.left) + [root.val] + inorder(root.right)

def preorder(root):
    if not root: return []
    return [root.val] + preorder(root.left) + preorder(root.right)

def level_order(root):
    if not root: return []
    result, q = [], deque([root])
    while q:
        node = q.popleft()
        result.append(node.val)
        if node.left: q.append(node.left)
        if node.right: q.append(node.right)
    return result

def height(root):
    if not root: return 0
    return 1 + max(height(root.left), height(root.right))

root = Node(1)
root.left = Node(2); root.right = Node(3)
root.left.left = Node(4); root.left.right = Node(5)

print(f"Inorder: {inorder(root)}")
print(f"Preorder: {preorder(root)}")
print(f"Level order: {level_order(root)}")
print(f"Height: {height(root)}")`
    }
  },
  "network-flow/ford-fulkerson": {
    explanation: `**Ford-Fulkerson** finds the **maximum flow** from source (s) to sink (t) in a flow network.

**Key Concepts:**
- **Capacity c(u,v):** Max flow allowed on edge (u,v)
- **Flow f(u,v):** Actual flow on edge
- **Residual Graph:** For each edge (u,v) with capacity c and flow f:
  - Forward edge: c-f remaining capacity
  - Backward edge: f units (can "undo" flow)
- **Augmenting Path:** Path from s to t in residual graph with positive capacity

**Algorithm:**
\`\`\`
while there exists augmenting path P from s to t:
    bottleneck = min capacity along P
    update flows along P (forward and backward edges)
    max_flow += bottleneck
return max_flow
\`\`\`

**Max-Flow Min-Cut Theorem:** The maximum flow equals the minimum cut capacity — a fundamental duality theorem.

**Edmond-Karp (BFS augmentation) = O(VE²)** is the standard implementation.`,
    complexity: [
      {
        op: "Ford-Fulkerson (DFS)",
        best: "O(E × max_flow)",
        avg: "O(E × max_flow)",
        worst: "O(E × max_flow)",
        space: "O(V+E)"
      },
      {
        op: "Edmonds-Karp (BFS)",
        best: "O(VE²)",
        avg: "O(VE²)",
        worst: "O(VE²)",
        space: "O(V+E)"
      },
      {
        op: "Dinic's",
        best: "O(V²E)",
        avg: "O(V²E)",
        worst: "O(V²E)",
        space: "O(V+E)"
      }
    ],
    realWorld: [
      "Network bandwidth optimization",
      "Supply chain logistics",
      "Bipartite matching",
      "Image segmentation",
      "Airline scheduling"
    ],
    keyPoints: [
      "Residual graph enables flow cancellation",
      "BFS augmentation (Edmonds-Karp) is polynomial",
      "Max-Flow = Min-Cut (duality theorem)",
      "Dinic's is fastest in practice"
    ],
    quiz: [
      {
        q: "What is the Max-Flow Min-Cut theorem?",
        opts: [
          "Max flow = number of edges",
          "Maximum flow = minimum cut capacity",
          "Min cut = min edges to remove",
          "Flow = capacity always"
        ],
        ans: 1,
        exp: "The maximum flow from s to t equals the capacity of the minimum cut — the smallest set of edges whose removal disconnects s from t. A fundamental result in combinatorics."
      },
      {
        q: "In Ford–Fulkerson, an augmenting path is…",
        opts: [
          "a path from source to sink on which every edge still has residual capacity",
          "a shortest path in the original graph",
          "a cycle with positive capacity",
          "any path from the sink back to the source"
        ],
        ans: 0,
        exp: "Pushing flow along such a path increases the total flow by the smallest residual capacity on it."
      },
      {
        q: "What does the max-flow min-cut theorem state?",
        opts: [
          "The maximum flow equals the capacity of a minimum cut",
          "The maximum flow equals the number of edges",
          "The maximum flow is the sum of all capacities",
          "Flows and cuts are unrelated"
        ],
        ans: 0,
        exp: "When no augmenting path is left, the vertices reachable from the source define a cut whose capacity equals the flow."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
#include <queue>
#include <climits>
#include <cstring>
using namespace std;

const int MAXV = 10;
int cap[MAXV][MAXV];  // capacity matrix

bool bfs(int s, int t, int V, vector<int>& parent) {
    vector<bool> visited(V, false);
    queue<int> q;
    q.push(s); visited[s] = true; parent[s] = -1;
    while (!q.empty()) {
        int u = q.front(); q.pop();
        for (int v = 0; v < V; v++) {
            if (!visited[v] && cap[u][v] > 0) {
                q.push(v); visited[v] = true; parent[v] = u;
                if (v == t) return true;
            }
        }
    }
    return false;
}

// Edmonds-Karp: O(VE^2)
int maxFlow(int s, int t, int V) {
    vector<int> parent(V);
    int flow = 0;
    while (bfs(s, t, V, parent)) {
        // Find min capacity along augmenting path
        int pathFlow = INT_MAX;
        for (int v = t; v != s; v = parent[v])
            pathFlow = min(pathFlow, cap[parent[v]][v]);
        // Update residual capacities
        for (int v = t; v != s; v = parent[v]) {
            int u = parent[v];
            cap[u][v] -= pathFlow;
            cap[v][u] += pathFlow;  // backward edge
        }
        flow += pathFlow;
    }
    return flow;
}

int main() {
    int V = 6;
    memset(cap, 0, sizeof(cap));
    // Graph: 0=source, 5=sink
    cap[0][1]=16; cap[0][2]=13;
    cap[1][2]=10; cap[1][3]=12;
    cap[2][1]=4;  cap[2][4]=14;
    cap[3][2]=9;  cap[3][5]=20;
    cap[4][3]=7;  cap[4][5]=4;
    
    cout << "Max Flow: " << maxFlow(0, 5, V) << endl;  // Expected: 23
    return 0;
}`,
      java: `import java.util.*;
public class FordFulkerson {
    int[][] cap;
    int V;
    FordFulkerson(int V){this.V=V;cap=new int[V][V];}
    void addEdge(int u,int v,int c){cap[u][v]+=c;}
    boolean bfs(int s,int t,int[]parent){
        boolean[]vis=new boolean[V];
        Queue<Integer>q=new LinkedList<>();
        q.offer(s);vis[s]=true;parent[s]=-1;
        while(!q.isEmpty()){
            int u=q.poll();
            for(int v=0;v<V;v++)
                if(!vis[v]&&cap[u][v]>0){q.offer(v);vis[v]=true;parent[v]=u;if(v==t)return true;}
        }
        return false;
    }
    int maxFlow(int s,int t){
        int[]parent=new int[V];int flow=0;
        while(bfs(s,t,parent)){
            int pf=Integer.MAX_VALUE;
            for(int v=t;v!=s;v=parent[v])pf=Math.min(pf,cap[parent[v]][v]);
            for(int v=t;v!=s;v=parent[v]){int u=parent[v];cap[u][v]-=pf;cap[v][u]+=pf;}
            flow+=pf;
        }
        return flow;
    }
    public static void main(String[]a){
        FordFulkerson ff=new FordFulkerson(6);
        ff.addEdge(0,1,16);ff.addEdge(0,2,13);ff.addEdge(1,2,10);ff.addEdge(1,3,12);
        ff.addEdge(2,1,4);ff.addEdge(2,4,14);ff.addEdge(3,2,9);ff.addEdge(3,5,20);
        ff.addEdge(4,3,7);ff.addEdge(4,5,4);
        System.out.println("Max Flow: "+ff.maxFlow(0,5));
    }
}`,
      python: `from collections import deque

def bfs(cap, s, t, parent):
    visited = set([s])
    q = deque([s])
    while q:
        u = q.popleft()
        for v in range(len(cap)):
            if v not in visited and cap[u][v] > 0:
                visited.add(v)
                parent[v] = u
                if v == t:
                    return True
                q.append(v)
    return False

def edmonds_karp(cap, s, t):
    V = len(cap)
    parent = [-1] * V
    max_flow = 0
    while bfs(cap, s, t, parent):
        # Find bottleneck
        path_flow = float('inf')
        v = t
        while v != s:
            u = parent[v]
            path_flow = min(path_flow, cap[u][v])
            v = u
        # Update capacities
        v = t
        while v != s:
            u = parent[v]
            cap[u][v] -= path_flow
            cap[v][u] += path_flow
            v = u
        max_flow += path_flow
        parent = [-1] * V
    return max_flow

# Example graph (0=source, 5=sink)
V = 6
cap = [[0]*V for _ in range(V)]
cap[0][1]=16; cap[0][2]=13; cap[1][2]=10; cap[1][3]=12
cap[2][1]=4;  cap[2][4]=14; cap[3][2]=9;  cap[3][5]=20
cap[4][3]=7;  cap[4][5]=4

print(f"Max Flow: {edmonds_karp(cap, 0, 5)}")  # Expected: 23`
    }
  }
};

export default LEGACY_CONTENT;
