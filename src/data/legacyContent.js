/**
 * Legacy "reading" lessons carried over from the original prototype
 * (previously split across content.js, curriculum.js and remainingTopics.js).
 * They have an explanation, complexity table, code and a short quiz, but no
 * step-recorded visualization yet. Shown in the UI with a "Reading" badge.
 * Generated once by a migration script; edit freely.
 */
const LEGACY_CONTENT = {
  "arrays/introduction": {
    explanation: `## What is an Array?
An array stores elements at **contiguous memory locations**. Each element is accessed directly using its index in **O(1)** time.

**Memory Layout** (int array, 4 bytes each, starting at address 1000):
| Index | Address | Value |
|-------|---------|-------|
| 0 | 1000 | 10 |
| 1 | 1004 | 20 |
| 2 | 1008 | 30 |
| i | 1000 + i×4 | ... |

**Access formula:** \`base_address + index × element_size\` → always O(1)

**Types:**
- **Static Array:** Fixed size at declaration time
- **Dynamic Array:** Resizes automatically (vector/ArrayList/list)
- **Multi-dimensional:** 2D grid, 3D cube

**Key Properties:**
- Homogeneous — all elements same data type
- Cache-friendly — spatial locality improves performance
- Zero-indexed in C++, Java, Python`,
    complexity: [
      {
        op: "Access by index",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(1)",
        space: "O(1)"
      },
      {
        op: "Search (linear)",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Insert at end",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(n)*",
        space: "O(1)"
      },
      {
        op: "Insert at middle",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Delete",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Image pixels (2D RGB array)",
      "Spreadsheet cells",
      "Database rows/columns",
      "Game boards",
      "Audio samples"
    ],
    keyPoints: [
      "Zero-based indexing",
      "O(1) access via address formula",
      "Contiguous = cache-friendly",
      "Dynamic arrays double capacity when full"
    ],
    quiz: [
      {
        q: "Time complexity of accessing arr[i]?",
        opts: [
          "O(n)",
          "O(log n)",
          "O(1)",
          "O(n²)"
        ],
        ans: 2,
        exp: "Direct address calculation: base + i × size. Always O(1) regardless of array size."
      },
      {
        q: "Why are arrays cache-friendly?",
        opts: [
          "They are sorted",
          "They use pointers",
          "Contiguous memory — spatial locality",
          "They use hashing"
        ],
        ans: 2,
        exp: "When CPU loads arr[i], it loads nearby memory into cache. Next accesses arr[i+1], arr[i+2] are already cached — very fast."
      },
      {
        q: "Why is reading a[i] from an array O(1)?",
        opts: [
          "Its address is base + i × element size, computed directly",
          "The array is scanned from the start until index i",
          "Because arrays are always sorted",
          "Because i is usually small"
        ],
        ans: 0,
        exp: "Array elements are stored contiguously, so the address of a[i] is one multiplication and one addition away — no scanning."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
using namespace std;
int main() {
    // Static array
    int arr[5] = {10, 20, 30, 40, 50};
    for (int i = 0; i < 5; i++) cout << arr[i] << " ";
    cout << endl;
    
    // Dynamic array
    vector<int> v = {1, 2, 3, 4, 5};
    v.push_back(6);
    for (int x : v) cout << x << " ";
    cout << endl;
    
    // 2D array
    int mat[3][3] = {{1,2,3},{4,5,6},{7,8,9}};
    for (auto& row : mat) {
        for (int x : row) cout << x << " ";
        cout << endl;
    }
    return 0;
}`,
      java: `import java.util.ArrayList;
public class Arrays {
    public static void main(String[] args) {
        int[] arr = {10, 20, 30, 40, 50};
        for (int x : arr) System.out.print(x + " ");
        System.out.println("Length: " + arr.length);
        
        int[][] mat = {{1,2,3},{4,5,6},{7,8,9}};
        for (int[] row : mat) {
            for (int x : row) System.out.print(x + " ");
            System.out.println();
        }
        
        ArrayList<Integer> list = new ArrayList<>();
        for (int i = 1; i <= 5; i++) list.add(i * 10);
        System.out.println(list);
    }
}`,
      python: `# 1D list
arr = [10, 20, 30, 40, 50]
print(arr, "Length:", len(arr))
print("First:", arr[0], "Last:", arr[-1])

# 2D list
matrix = [[1,2,3],[4,5,6],[7,8,9]]
for row in matrix:
    print(row)

# List comprehension
squares = [i**2 for i in range(1, 6)]
print("Squares:", squares)`
    }
  },
  "arrays/traversal": {
    explanation: `## Array Traversal
Visit every element exactly once. Foundation of almost all array algorithms.

**Patterns:**
\`\`\`
Forward:  for i = 0 to n-1: process(arr[i])
Backward: for i = n-1 to 0: process(arr[i])
Step:     for i = 0 to n-1 step k: process(arr[i])
\`\`\`

**Common tasks:** Sum, Max/Min, Count, Filter, Transform

**Two-Pointer Traversal:** Use left and right pointers moving toward each other — useful for palindrome check, two sum, etc.`,
    complexity: [
      {
        op: "Traversal",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Find sum",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Find max/min",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Printing shopping cart",
      "Total price calculation",
      "Finding max score"
    ],
    keyPoints: [
      "Always O(n) — must visit every element",
      "Forward: 0 to n-1",
      "Backward: n-1 to 0",
      "Track running values (sum, max) in a variable"
    ],
    quiz: [
      {
        q: "Time complexity of traversing n elements?",
        opts: [
          "O(1)",
          "O(log n)",
          "O(n)",
          "O(n²)"
        ],
        ans: 2,
        exp: "Must visit each element once — n iterations = O(n)."
      },
      {
        q: "How many elements does a full traversal of an array of n elements visit?",
        opts: [
          "n",
          "n − 1",
          "log n",
          "n²"
        ],
        ans: 0,
        exp: "Every element is visited exactly once, so traversal is O(n)."
      },
      {
        q: "Which Python loop visits every index of a from the last to the first?",
        opts: [
          "for i in range(len(a) - 1, -1, -1):",
          "for i in range(len(a), 0, -1):",
          "for i in range(len(a) - 1, 0, -1):",
          "for i in range(-1, len(a)):"
        ],
        ans: 0,
        exp: "range(len(a) − 1, −1, −1) yields n − 1, …, 0. range(len(a), 0, −1) starts at the invalid index n, and stopping at 0 (exclusive) skips index 0."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
#include <climits>
using namespace std;
int main() {
    vector<int> arr = {64,25,12,90,37,45,8,71};
    int n = arr.size();
    long long sum = 0; int maxv = INT_MIN, minv = INT_MAX;
    for (int x : arr) { sum += x; maxv = max(maxv,x); minv = min(minv,x); }
    cout << "Sum=" << sum << " Max=" << maxv << " Min=" << minv << endl;
    cout << "Avg=" << (double)sum/n << endl;
    // Even numbers
    for (int x : arr) if (x%2==0) cout << x << " "; cout << endl;
    return 0;
}`,
      java: `public class Traversal {
    public static void main(String[] args) {
        int[] arr = {64,25,12,90,37,45,8,71};
        long sum=0; int max=Integer.MIN_VALUE, min=Integer.MAX_VALUE;
        for (int x : arr) { sum+=x; if(x>max)max=x; if(x<min)min=x; }
        System.out.println("Sum="+sum+" Max="+max+" Min="+min);
        System.out.printf("Avg=%.2f%n",(double)sum/arr.length);
    }
}`,
      python: `arr = [64,25,12,90,37,45,8,71]
print(f"Sum={sum(arr)} Max={max(arr)} Min={min(arr)}")
print(f"Avg={sum(arr)/len(arr):.2f}")
print("Evens:", [x for x in arr if x%2==0])
print("Backward:", arr[::-1])`
    }
  },
  "arrays/insertion": {
    explanation: `## Array Insertion
**End:** O(1) — just append.
**Middle/Beginning:** O(n) — must shift elements right.

**Shift right-to-left** (crucial — avoids overwriting):
\`\`\`
for i = n-1 down to k:
    arr[i+1] = arr[i]
arr[k] = val
\`\`\`

**Dynamic arrays** double capacity when full (amortized O(1) for push_back).`,
    complexity: [
      {
        op: "Insert at end",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(n)*",
        space: "O(1)"
      },
      {
        op: "Insert at beginning",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Insert at k",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Shopping cart add item",
      "Spreadsheet row insert",
      "Sorted list insert"
    ],
    keyPoints: [
      "Shift RIGHT TO LEFT to avoid overwriting",
      "End insertion O(1)",
      "Middle/start O(n)",
      "Dynamic arrays double capacity"
    ],
    quiz: [
      {
        q: "Why shift right-to-left when inserting?",
        opts: [
          "Faster",
          "Avoids overwriting elements before moving them",
          "Language requirement",
          "Better cache"
        ],
        ans: 1,
        exp: "If we shift left-to-right, arr[k+1]=arr[k] overwrites arr[k+1] before we move it. Right-to-left preserves all values."
      },
      {
        q: "Inserting a value at index 0 of an array holding n elements shifts how many elements?",
        opts: [
          "n",
          "1",
          "0",
          "n / 2"
        ],
        ans: 0,
        exp: "Every existing element moves one place right to make room, so it is O(n)."
      },
      {
        q: "Appending at the END of a dynamic array that still has spare capacity costs…",
        opts: [
          "O(1)",
          "O(n)",
          "O(log n)",
          "O(n²)"
        ],
        ans: 0,
        exp: "Nothing has to move; only when the array is full does it reallocate (which makes appends amortised O(1))."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
using namespace std;
void insertAt(vector<int>& a, int pos, int val) {
    a.push_back(0);
    for (int i=a.size()-1; i>pos; i--) a[i]=a[i-1];
    a[pos]=val;
}
int main() {
    vector<int> a = {10,20,30,40,50};
    a.push_back(60); // O(1)
    insertAt(a, 0, 5);  // O(n)
    insertAt(a, 3, 25); // O(n)
    for (int x:a) cout<<x<<" "; cout<<endl;
    return 0;
}`,
      java: `import java.util.*;
public class Insert {
    public static void main(String[] args) {
        ArrayList<Integer> a = new ArrayList<>(Arrays.asList(10,20,30,40,50));
        a.add(60);       // O(1)
        a.add(0, 5);     // O(n)
        a.add(3, 25);    // O(n)
        System.out.println(a);
    }
}`,
      python: `arr = [10,20,30,40,50]
arr.append(60)      # O(1)
arr.insert(0, 5)    # O(n)
arr.insert(3, 25)   # O(n)
print(arr)`
    }
  },
  "arrays/deletion": {
    explanation: `## Array Deletion
**End:** O(1) — just decrement size.
**Middle/Beginning:** O(n) — shift elements left.

**Shift left-to-right:**
\`\`\`
for i = k to n-2:
    arr[i] = arr[i+1]
n--
\`\`\`

Delete by value: find first (O(n)) then delete (O(n)).`,
    complexity: [
      {
        op: "Delete at end",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(1)",
        space: "O(1)"
      },
      {
        op: "Delete at beginning",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Delete at k",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Delete by value",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Remove cart item",
      "Delete spreadsheet row",
      "Remove completed task"
    ],
    keyPoints: [
      "Shift LEFT TO RIGHT when deleting",
      "End deletion O(1)",
      "Size decreases by 1",
      "Delete by value = search + delete"
    ],
    quiz: [
      {
        q: "Direction of shift when deleting?",
        opts: [
          "Right to left",
          "Left to right",
          "No shift needed",
          "Both"
        ],
        ans: 1,
        exp: "Shift arr[k]=arr[k+1], arr[k+1]=arr[k+2]... Left-to-right fills the gap without overwriting unprocessed elements."
      },
      {
        q: "Deleting the element at index i of an array of n elements shifts how many elements?",
        opts: [
          "n − i − 1",
          "i",
          "n",
          "1"
        ],
        ans: 0,
        exp: "Every element after index i moves one place left."
      },
      {
        q: "Why is deleting the LAST element of an array O(1)?",
        opts: [
          "No elements after it need to shift",
          "Because arrays are linked lists underneath",
          "Because the array is sorted",
          "It is not O(1)"
        ],
        ans: 0,
        exp: "With nothing after it, only the size changes."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
int main() {
    vector<int> a = {10,20,30,40,50,60};
    a.erase(a.begin());          // delete first O(n)
    a.erase(a.end()-1);          // delete last  O(1)
    a.erase(a.begin()+1);        // delete index 1 O(n)
    auto it = find(a.begin(),a.end(),40);
    if(it!=a.end()) a.erase(it); // delete by value
    for(int x:a) cout<<x<<" "; cout<<endl;
    return 0;
}`,
      java: `import java.util.*;
public class Delete {
    public static void main(String[] args) {
        ArrayList<Integer> a = new ArrayList<>(Arrays.asList(10,20,30,40,50,60));
        a.remove(0);                  // by index
        a.remove(Integer.valueOf(40)); // by value
        System.out.println(a);
    }
}`,
      python: `arr = [10,20,30,40,50,60]
arr.pop(0)      # delete first O(n)
arr.pop()       # delete last  O(1)
arr.remove(40)  # delete by value O(n)
print(arr)`
    }
  },
  "arrays/searching": {
    explanation: `## Searching in Arrays
**Linear Search — O(n):** Check each element. Works on unsorted arrays.

**Binary Search — O(log n):** Halve search space each step. Requires sorted array.
\`\`\`
lo=0, hi=n-1
while lo<=hi:
    mid = lo + (hi-lo)/2
    if arr[mid]==target: return mid
    if arr[mid]<target:  lo = mid+1
    else:                hi = mid-1
\`\`\`

**Power of binary search:** 1 billion elements → max 30 comparisons!`,
    complexity: [
      {
        op: "Linear Search",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Binary Search",
        best: "O(1)",
        avg: "O(log n)",
        worst: "O(log n)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "Ctrl+F find",
      "Dictionary lookup",
      "Database index search",
      "Git bisect"
    ],
    keyPoints: [
      "Linear: any array, O(n)",
      "Binary: sorted only, O(log n)",
      "log₂(1024)=10 — only 10 steps!",
      "Use lo+(hi-lo)/2 to avoid overflow"
    ],
    quiz: [
      {
        q: "Max comparisons for binary search on 1024 elements?",
        opts: [
          "1024",
          "512",
          "10",
          "20"
        ],
        ans: 2,
        exp: "log₂(1024)=10. Each step halves the array."
      },
      {
        q: "Can binary search work on unsorted array?",
        opts: [
          "Yes",
          "No"
        ],
        ans: 1,
        exp: "Binary search needs sorted order to correctly eliminate half the array each step."
      },
      {
        q: "At most how many comparisons does binary search need on 16 sorted elements?",
        opts: [
          "5",
          "4",
          "8",
          "16"
        ],
        ans: 0,
        exp: "⌊log₂ 16⌋ + 1 = 5: each comparison halves the range 16 → 8 → 4 → 2 → 1."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
using namespace std;
int linear(const vector<int>& a, int t) {
    for (size_t i = 0; i < a.size(); i++)
        if (a[i] == t) return (int)i;
    return -1;
}

int binary(const vector<int>& a, int t) {
    int lo = 0, hi = (int)a.size() - 1;
    while (lo <= hi) {
        int m = lo + (hi - lo) / 2;
        if (a[m] == t) return m;
        else if (a[m] < t) lo = m + 1;
        else hi = m - 1;
    }
    return -1;
}

int main(){
    vector<int> u={64,25,12,22,11,90,34};
    vector<int> s={5,12,18,23,34,42,56,67,78,90};
    cout<<"Linear search 22: index "<<linear(u,22)<<endl;
    cout<<"Binary search 42: index "<<binary(s,42)<<endl;
    cout<<"Binary search 100: "<<(binary(s,100)==-1?"not found":"found")<<endl;
    return 0;
}`,
      java: `public class Searching {
    static int linear(int[] a, int t) {
        for (int i = 0; i < a.length; i++)
            if (a[i] == t) return i;
        return -1;
    }

    static int binary(int[] a, int t) {
        int lo = 0, hi = a.length - 1;
        while (lo <= hi) {
            int m = lo + (hi - lo) / 2;
            if (a[m] == t) return m;
            else if (a[m] < t) lo = m + 1;
            else hi = m - 1;
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] u = {64, 25, 12, 22, 11, 90, 34};
        int[] s = {5, 12, 18, 23, 34, 42, 56, 67, 78, 90};
        System.out.println("Linear 22: " + linear(u, 22));
        System.out.println("Binary 42: " + binary(s, 42));
    }
}`,
      python: `def linear(arr,t):
    for i,v in enumerate(arr):
        if v==t: return i
    return -1

def binary(arr,t):
    lo,hi=0,len(arr)-1
    while lo<=hi:
        mid=(lo+hi)//2
        if arr[mid]==t: return mid
        elif arr[mid]<t: lo=mid+1
        else: hi=mid-1
    return -1

u=[64,25,12,22,11,90,34]
s=[5,12,18,23,34,42,56,67,78,90]
print(f"Linear 22: index {linear(u,22)}")
print(f"Binary 42: index {binary(s,42)}")`
    }
  },
  "graph-algorithms/dijkstra": {
    explanation: `## Dijkstra's Shortest Path
Finds shortest path from source to all vertices in weighted graph (non-negative weights).

**Algorithm (min-heap version):**
1. dist[src]=0, all others=∞
2. Min-heap: {dist, vertex}
3. Extract min (u), for each neighbor v:
   - If dist[u]+w(u,v) < dist[v]: update dist[v], add to heap

**Why non-negative?** Once extracted, distance is finalized. Negative edges could invalidate this.

**Time:** O((V+E) log V) with binary heap.`,
    complexity: [
      {
        op: "With min-heap",
        best: "O(V)",
        avg: "O((V+E)logV)",
        worst: "O((V+E)logV)",
        space: "O(V+E)"
      },
      {
        op: "Without heap (dense)",
        best: "O(V²)",
        avg: "O(V²)",
        worst: "O(V²)",
        space: "O(V)"
      }
    ],
    realWorld: [
      "Google Maps",
      "Network routing (OSPF)",
      "GPS navigation",
      "Social network shortest connection"
    ],
    keyPoints: [
      "Non-negative weights only",
      "Greedy: finalize min-distance vertex",
      "Min-heap for efficiency",
      "Use Bellman-Ford for negative weights"
    ],
    quiz: [
      {
        q: "Why does Dijkstra fail with negative edges?",
        opts: [
          "Too slow",
          "Greedy finalization wrong — negative edge later could give shorter path",
          "Needs sorted edges",
          "Doesn't exist"
        ],
        ans: 1,
        exp: "Once vertex extracted = distance finalized. But a later negative edge could reduce it — violating the greedy assumption."
      },
      {
        q: "Dijkstra's algorithm can give WRONG answers when…",
        opts: [
          "some edge weights are negative",
          "the graph has cycles",
          "the graph is undirected",
          "several edges have the same weight"
        ],
        ans: 0,
        exp: "It assumes a vertex's distance is final once it is taken from the priority queue; a negative edge found later could still lower it. Use Bellman–Ford instead."
      },
      {
        q: "In the listing, what is the line `if dist > d[u]: continue` for?",
        opts: [
          "To skip stale queue entries for vertices that were already reached more cheaply",
          "To stop as soon as the target is reached",
          "To reject negative weights",
          "It is needed only to make the loop terminate"
        ],
        ans: 0,
        exp: "The same vertex can be pushed several times with different distances; only the entry matching the current best distance is processed."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
#include <queue>
#include <climits>
using namespace std;
typedef pair<int,int> pii;
// adj[u] holds edges {weight, v}
vector<int> dijkstra(int src, int V, vector<vector<pii>>& adj) {
    vector<int> d(V, INT_MAX);
    priority_queue<pii, vector<pii>, greater<pii>> pq;   // min-heap of {distance, vertex}
    d[src] = 0;
    pq.push({0, src});
    while (!pq.empty()) {
        auto [dist, u] = pq.top();
        pq.pop();
        if (dist > d[u]) continue;                       // a stale entry
        for (auto [w, v] : adj[u]) {
            if (d[u] + w < d[v]) {                       // relax the edge u → v
                d[v] = d[u] + w;
                pq.push({d[v], v});
            }
        }
    }
    return d;
}

int main() {
    int V = 5;
    vector<vector<pii>> adj(V);
    adj[0].push_back({4, 1});
    adj[0].push_back({2, 2});
    adj[1].push_back({5, 3});
    adj[2].push_back({1, 1});
    adj[2].push_back({8, 3});
    adj[3].push_back({2, 4});
    auto d = dijkstra(0, V, adj);
    for (int i = 0; i < V; i++) cout << "0->" << i << "=" << d[i] << endl;
}`,
      java: `import java.util.*;
public class Dijkstra {
    // adj.get(u) holds edges {weight, v}
    static int[] dijkstra(int src, int V, List<List<int[]>> adj) {
        int[] d = new int[V];
        Arrays.fill(d, Integer.MAX_VALUE);
        d[src] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(x -> x[0]));
        pq.offer(new int[] {0, src});
        while (!pq.isEmpty()) {
            int[] top = pq.poll();
            int dist = top[0], u = top[1];
            if (dist > d[u]) continue;          // a stale entry: u was already reached more cheaply
            for (int[] e : adj.get(u)) {
                int w = e[0], v = e[1];
                if (d[u] + w < d[v]) {          // relax the edge u → v
                    d[v] = d[u] + w;
                    pq.offer(new int[] {d[v], v});
                }
            }
        }
        return d;
    }

    static void addEdge(List<List<int[]>> adj, int u, int v, int w) {
        adj.get(u).add(new int[] {w, v});
    }

    public static void main(String[] args) {
        int V = 5;
        List<List<int[]>> adj = new ArrayList<>();
        for (int i = 0; i < V; i++) adj.add(new ArrayList<>());
        addEdge(adj, 0, 1, 4);
        addEdge(adj, 0, 2, 2);
        addEdge(adj, 1, 3, 5);
        addEdge(adj, 2, 1, 1);
        addEdge(adj, 2, 3, 8);
        addEdge(adj, 3, 4, 2);
        int[] d = dijkstra(0, V, adj);
        for (int i = 0; i < V; i++) System.out.println("0->" + i + "=" + d[i]);
    }
}`,
      python: `import heapq


def dijkstra(src, V, adj):
    """adj[u] is a list of (weight, v) edges."""
    d = [float("inf")] * V
    d[src] = 0
    heap = [(0, src)]                 # min-heap of (distance, vertex)
    while heap:
        dist, u = heapq.heappop(heap)
        if dist > d[u]: continue      # a stale entry: u was already reached more cheaply
        for w, v in adj[u]:
            if d[u] + w < d[v]:       # relax the edge u → v
                d[v] = d[u] + w
                heapq.heappush(heap, (d[v], v))
    return d


V = 5
adj = [[] for _ in range(V)]
adj[0] += [(4, 1), (2, 2)]
adj[1] += [(5, 3)]
adj[2] += [(1, 1), (8, 3)]
adj[3] += [(2, 4)]
d = dijkstra(0, V, adj)
for i, x in enumerate(d):
    print(f"0->{i}={x}")`
    }
  },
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
