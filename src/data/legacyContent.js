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
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
using namespace std;
int linear(const vector<int>& a, int t){for(int i=0;i<a.size();i++)if(a[i]==t)return i;return -1;}
int binary(const vector<int>& a, int t){int lo=0,hi=a.size()-1;while(lo<=hi){int m=lo+(hi-lo)/2;if(a[m]==t)return m;else if(a[m]<t)lo=m+1;else hi=m-1;}return -1;}
int main(){
    vector<int> u={64,25,12,22,11,90,34};
    vector<int> s={5,12,18,23,34,42,56,67,78,90};
    cout<<"Linear search 22: index "<<linear(u,22)<<endl;
    cout<<"Binary search 42: index "<<binary(s,42)<<endl;
    cout<<"Binary search 100: "<<(binary(s,100)==-1?"not found":"found")<<endl;
    return 0;
}`,
      java: `public class Searching {
    static int linear(int[]a,int t){for(int i=0;i<a.length;i++)if(a[i]==t)return i;return -1;}
    static int binary(int[]a,int t){int lo=0,hi=a.length-1;while(lo<=hi){int m=lo+(hi-lo)/2;if(a[m]==t)return m;else if(a[m]<t)lo=m+1;else hi=m-1;}return -1;}
    public static void main(String[]args){
        int[]u={64,25,12,22,11,90,34}, s={5,12,18,23,34,42,56,67,78,90};
        System.out.println("Linear 22: "+linear(u,22));
        System.out.println("Binary 42: "+binary(s,42));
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
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <vector>
#include <queue>
#include <climits>
using namespace std;
typedef pair<int,int> pii;
vector<int> dijkstra(int src,int V,vector<vector<pii>>&adj){
    vector<int>d(V,INT_MAX);
    priority_queue<pii,vector<pii>,greater<pii>>pq;
    d[src]=0; pq.push({0,src});
    while(!pq.empty()){
        auto[dist,u]=pq.top();pq.pop();
        if(dist>d[u])continue;
        for(auto[w,v]:adj[u])if(d[u]+w<d[v]){d[v]=d[u]+w;pq.push({d[v],v});}
    }
    return d;
}
int main(){
    int V=5; vector<vector<pii>>adj(V);
    adj[0].push_back({4,1});adj[0].push_back({2,2});
    adj[1].push_back({5,3});adj[2].push_back({1,1});adj[2].push_back({8,3});adj[3].push_back({2,4});
    auto d=dijkstra(0,V,adj);
    for(int i=0;i<V;i++)cout<<"0->"<<i<<"="<<d[i]<<endl;
}`,
      java: `import java.util.*;
public class Dijkstra {
    static int[]dijkstra(int src,int V,List<List<int[]>>adj){
        int[]d=new int[V];Arrays.fill(d,Integer.MAX_VALUE);d[src]=0;
        PriorityQueue<int[]>pq=new PriorityQueue<>(Comparator.comparingInt(a->a[0]));
        pq.offer(new int[]{0,src});
        while(!pq.isEmpty()){int[]c=pq.poll();int dist=c[0],u=c[1];if(dist>d[u])continue;for(int[]e:adj.get(u)){int w=e[0],v=e[1];if(d[u]+w<d[v]){d[v]=d[u]+w;pq.offer(new int[]{d[v],v});}}}
        return d;
    }
    public static void main(String[]a){
        int V=5;List<List<int[]>>adj=new ArrayList<>();for(int i=0;i<V;i++)adj.add(new ArrayList<>());
        adj.get(0).add(new int[]{4,1});adj.get(0).add(new int[]{2,2});adj.get(1).add(new int[]{5,3});adj.get(2).add(new int[]{1,1});adj.get(2).add(new int[]{8,3});adj.get(3).add(new int[]{2,4});
        int[]d=dijkstra(0,V,adj);for(int i=0;i<V;i++)System.out.println("0->"+i+"="+d[i]);
    }
}`,
      python: `import heapq
def dijkstra(src,V,adj):
    d=[float('inf')]*V; d[src]=0
    heap=[(0,src)]
    while heap:
        dist,u=heapq.heappop(heap)
        if dist>d[u]:continue
        for w,v in adj[u]:
            if d[u]+w<d[v]:d[v]=d[u]+w;heapq.heappush(heap,(d[v],v))
    return d
V=5;adj=[[]for _ in range(V)]
adj[0]+=[(4,1),(2,2)];adj[1]+=[(5,3)];adj[2]+=[(1,1),(8,3)];adj[3]+=[(2,4)]
d=dijkstra(0,V,adj)
for i,x in enumerate(d):print(f"0->{i}={x}")`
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
  "strings/palindrome": {
    explanation: `A **Palindrome** is a string that reads the same forwards and backwards.
Examples: "racecar", "madam", "level", "A man a plan a canal Panama" (ignoring spaces/case)

**Approach 1: Two Pointers — O(n)**
Compare characters from both ends moving inward:
\`\`\`
left = 0, right = n-1
while left < right:
    if s[left] != s[right]: return False
    left++, right--
return True
\`\`\`

**Approach 2: Reverse and Compare — O(n)**
\`\`\`
return s == reverse(s)
\`\`\`

**Approach 3: Recursion — O(n)**
\`\`\`
isPalin(s, l, r):
    if l >= r: return True
    if s[l] != s[r]: return False
    return isPalin(s, l+1, r-1)
\`\`\`

**Longest Palindromic Substring (Expand Around Center) — O(n²):**
For each character, expand outward while characters match.

**Manacher's Algorithm** can find all palindromes in O(n) — covered in Advanced section.`,
    complexity: [
      {
        op: "Check palindrome (2 ptr)",
        best: "O(1)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Check palindrome (reverse)",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(n)"
      },
      {
        op: "Longest palindrome substring",
        best: "O(n)",
        avg: "O(n²)",
        worst: "O(n²)",
        space: "O(1)"
      }
    ],
    realWorld: [
      "DNA sequence analysis (palindromic sequences)",
      "Data validation",
      "Word games",
      "Cryptography"
    ],
    keyPoints: [
      "Two-pointer is O(n) space O(1)",
      "Expand-around-center for longest palindrome",
      "Ignore case and spaces for phrase palindromes",
      "Even and odd length palindromes differ"
    ],
    quiz: [
      {
        q: "What is the time complexity of checking if a string is a palindrome using two pointers?",
        opts: [
          "O(1)",
          "O(n)",
          "O(n²)",
          "O(log n)"
        ],
        ans: 1,
        exp: "Two pointers start at ends and meet in the middle — at most n/2 comparisons = O(n)."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <string>
#include <algorithm>
#include <vector>
using namespace std;

bool isPalindrome(const string& s) {
    int l = 0, r = s.size() - 1;
    while (l < r) {
        if (s[l] != s[r]) return false;
        l++; r--;
    }
    return true;
}

// Ignore non-alphanumeric, case-insensitive
bool isPalindromePhrase(string s) {
    string cleaned;
    for (char c : s)
        if (isalnum(c)) cleaned += tolower(c);
    int l = 0, r = cleaned.size() - 1;
    while (l < r) {
        if (cleaned[l] != cleaned[r]) return false;
        l++; r--;
    }
    return true;
}

// Longest palindromic substring — expand around center
string longestPalindrome(const string& s) {
    int n = s.size(), start = 0, maxLen = 1;
    auto expand = [&](int l, int r) {
        while (l >= 0 && r < n && s[l] == s[r]) { l--; r++; }
        if (r - l - 1 > maxLen) { maxLen = r - l - 1; start = l + 1; }
    };
    for (int i = 0; i < n; i++) {
        expand(i, i);     // odd length
        expand(i, i+1);   // even length
    }
    return s.substr(start, maxLen);
}

int main() {
    vector<string> tests = {"racecar", "hello", "madam", "level", "abcba"};
    for (auto& s : tests)
        cout << s << ": " << (isPalindrome(s) ? "PALINDROME" : "not") << endl;
    
    cout << isPalindromePhrase("A man a plan a canal Panama") << endl;  // 1
    
    string s = "babad";
    cout << "Longest palindrome in '" << s << "': " << longestPalindrome(s) << endl;
    return 0;
}`,
      java: `public class Palindrome {
    static boolean isPalindrome(String s) {
        int l = 0, r = s.length() - 1;
        while (l < r) {
            if (s.charAt(l) != s.charAt(r)) return false;
            l++; r--;
        }
        return true;
    }
    
    static boolean isPalindromePhrase(String s) {
        String cleaned = s.toLowerCase().replaceAll("[^a-z0-9]", "");
        int l = 0, r = cleaned.length() - 1;
        while (l < r) {
            if (cleaned.charAt(l) != cleaned.charAt(r)) return false;
            l++; r--;
        }
        return true;
    }
    
    static String longestPalindrome(String s) {
        int n = s.length(), start = 0, maxLen = 1;
        for (int i = 0; i < n; i++) {
            // Odd
            int l = i, r = i;
            while (l >= 0 && r < n && s.charAt(l) == s.charAt(r)) { l--; r++; }
            if (r-l-1 > maxLen) { maxLen = r-l-1; start = l+1; }
            // Even
            l = i; r = i+1;
            while (l >= 0 && r < n && s.charAt(l) == s.charAt(r)) { l--; r++; }
            if (r-l-1 > maxLen) { maxLen = r-l-1; start = l+1; }
        }
        return s.substring(start, start+maxLen);
    }
    
    public static void main(String[] args) {
        System.out.println(isPalindrome("racecar"));
        System.out.println(isPalindrome("hello"));
        System.out.println(isPalindromePhrase("A man a plan a canal Panama"));
        System.out.println(longestPalindrome("babad"));
    }
}`,
      python: `def is_palindrome(s):
    """Two pointer — O(n) time, O(1) space"""
    l, r = 0, len(s) - 1
    while l < r:
        if s[l] != s[r]:
            return False
        l += 1; r -= 1
    return True

def is_palindrome_phrase(s):
    """Ignore non-alphanumeric, case insensitive"""
    cleaned = ''.join(c.lower() for c in s if c.isalnum())
    return cleaned == cleaned[::-1]

def longest_palindrome(s):
    """Expand around center — O(n²)"""
    n = len(s)
    start, max_len = 0, 1
    
    def expand(l, r):
        nonlocal start, max_len
        while l >= 0 and r < n and s[l] == s[r]:
            l -= 1; r += 1
        if r - l - 1 > max_len:
            max_len = r - l - 1
            start = l + 1
    
    for i in range(n):
        expand(i, i)      # odd length
        expand(i, i + 1)  # even length
    
    return s[start:start + max_len]

words = ["racecar", "hello", "madam", "level", "abcba"]
for w in words:
    print(f"{w}: {'PALINDROME' if is_palindrome(w) else 'not'}")

print(is_palindrome_phrase("A man a plan a canal Panama"))
print(f"Longest in 'babad': {longest_palindrome('babad')}")
print(f"Longest in 'cbbd': {longest_palindrome('cbbd')}")`
    }
  },
  "strings/frequency-counting": {
    explanation: `**Frequency Counting** uses a hash map or array to count occurrences of elements. It's a fundamental technique that turns O(n²) solutions into O(n).

**Using a Hash Map:**
\`\`\`
freq = {}
for each element x:
    freq[x] = freq.get(x, 0) + 1
\`\`\`

**Using an Array (for characters):**
Since ASCII has 256 characters, use int[256]:
\`\`\`
int count[256] = {0}
for each char c in s:
    count[c]++
\`\`\`

**Classic Problems using Frequency Counting:**
1. **Anagram Check:** Same characters same frequency
2. **First Non-Repeating Character:** frequency = 1
3. **Most Frequent Element:** max of frequency map
4. **Two Sum:** complement lookup in hash map
5. **Subarray with 0 sum:** prefix sum frequencies

**Time Complexity:** O(n) to build, O(1) to lookup.`,
    complexity: [
      {
        op: "Build frequency map",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(k)"
      },
      {
        op: "Lookup frequency",
        best: "O(1)",
        avg: "O(1)",
        worst: "O(n)",
        space: "O(1)"
      },
      {
        op: "Find most frequent",
        best: "O(n)",
        avg: "O(n)",
        worst: "O(n)",
        space: "O(k)"
      }
    ],
    realWorld: [
      "Word frequency in search engines",
      "Character count for compression",
      "Analytics dashboards",
      "Spam detection",
      "Recommendation systems"
    ],
    keyPoints: [
      "Use HashMap for general counting — O(n)",
      "Use int[256] for characters — O(1) space effectively",
      "Anagram: same frequency map",
      "First unique: traverse and check freq=1"
    ],
    quiz: [
      {
        q: "How do you check if two strings are anagrams in O(n)?",
        opts: [
          "Sort both — O(n log n)",
          "Nested loops — O(n²)",
          "Frequency count each — O(n)",
          "Compare length — O(1)"
        ],
        ans: 2,
        exp: "Count character frequencies of both strings. If all frequencies match, they are anagrams. O(n) time, O(1) space for fixed alphabet."
      }
    ],
    codes: {
      cpp: `#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    string s = "programming";
    
    // Character frequency
    unordered_map<char, int> freq;
    for (char c : s) freq[c]++;
    
    cout << "Frequencies in '" << s << "':" << endl;
    for (auto& [c, cnt] : freq)
        cout << "  '" << c << "': " << cnt << endl;
    
    // First non-repeating character
    char first = 0;
    for (char c : s) {
        if (freq[c] == 1) { first = c; break; }
    }
    cout << "First non-repeating: " << first << endl;
    
    // Anagram check
    auto isAnagram = [](string a, string b) {
        if (a.size() != b.size()) return false;
        int count[256] = {};
        for (char c : a) count[c]++;
        for (char c : b) count[c]--;
        for (int x : count) if (x != 0) return false;
        return true;
    };
    cout << "'listen' & 'silent' anagram: " << isAnagram("listen","silent") << endl;
    cout << "'hello' & 'world' anagram: " << isAnagram("hello","world") << endl;
    
    // Most frequent element
    auto [maxChar, maxCnt] = *max_element(freq.begin(), freq.end(),
        [](auto& a, auto& b){ return a.second < b.second; });
    cout << "Most frequent: '" << maxChar << "' (" << maxCnt << " times)" << endl;
    
    return 0;
}`,
      java: `import java.util.*;

public class FrequencyCount {
    public static void main(String[] args) {
        String s = "programming";
        
        // Build frequency map
        Map<Character, Integer> freq = new HashMap<>();
        for (char c : s.toCharArray())
            freq.put(c, freq.getOrDefault(c, 0) + 1);
        
        System.out.println("Frequencies: " + freq);
        
        // First non-repeating
        for (char c : s.toCharArray()) {
            if (freq.get(c) == 1) {
                System.out.println("First non-repeating: " + c);
                break;
            }
        }
        
        // Anagram check
        System.out.println("listen/silent: " + isAnagram("listen","silent"));
        System.out.println("hello/world: " + isAnagram("hello","world"));
        
        // Group anagrams
        String[] words = {"eat","tea","tan","ate","nat","bat"};
        Map<String, List<String>> groups = new HashMap<>();
        for (String w : words) {
            char[] chars = w.toCharArray();
            Arrays.sort(chars);
            String key = new String(chars);
            groups.computeIfAbsent(key, k->new ArrayList<>()).add(w);
        }
        System.out.println("Anagram groups: " + groups);
    }
    
    static boolean isAnagram(String a, String b) {
        if (a.length() != b.length()) return false;
        int[] count = new int[26];
        for (char c : a.toCharArray()) count[c-'a']++;
        for (char c : b.toCharArray()) count[c-'a']--;
        for (int x : count) if (x != 0) return false;
        return true;
    }
}`,
      python: `from collections import Counter, defaultdict

s = "programming"

# Character frequency using Counter
freq = Counter(s)
print(f"Frequencies: {dict(freq)}")
print(f"Most common 3: {freq.most_common(3)}")

# First non-repeating character
def first_unique(s):
    freq = Counter(s)
    for c in s:
        if freq[c] == 1:
            return c
    return None

print(f"First non-repeating in '{s}': {first_unique(s)}")

# Anagram check
def is_anagram(a, b):
    return Counter(a) == Counter(b)

print(f"listen/silent: {is_anagram('listen','silent')}")
print(f"hello/world: {is_anagram('hello','world')}")

# Group anagrams
def group_anagrams(words):
    groups = defaultdict(list)
    for w in words:
        key = tuple(sorted(w))
        groups[key].append(w)
    return list(groups.values())

words = ["eat","tea","tan","ate","nat","bat"]
print(f"Anagram groups: {group_anagrams(words)}")

# Frequency of words
sentence = "the quick brown fox jumps over the lazy dog the fox"
word_freq = Counter(sentence.split())
print(f"Word frequencies: {dict(word_freq)}")`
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
    static class Node{int val;Node left,right;Node(int v){val=v;}}
    static void inorder(Node r){if(r==null)return;inorder(r.left);System.out.print(r.val+" ");inorder(r.right);}
    static void levelOrder(Node root){
        if(root==null)return;
        Queue<Node> q=new LinkedList<>();q.offer(root);
        while(!q.isEmpty()){Node n=q.poll();System.out.print(n.val+" ");if(n.left!=null)q.offer(n.left);if(n.right!=null)q.offer(n.right);}
    }
    static int height(Node r){return r==null?0:1+Math.max(height(r.left),height(r.right));}
    public static void main(String[] a){
        Node root=new Node(1);root.left=new Node(2);root.right=new Node(3);
        root.left.left=new Node(4);root.left.right=new Node(5);
        System.out.print("Inorder: ");inorder(root);System.out.println();
        System.out.print("Level order: ");levelOrder(root);System.out.println();
        System.out.println("Height: "+height(root));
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
