// ============================================================
//  SUBTOPIC CONTENT DATABASE
//  All explanations, code snippets, complexity, quiz per subtopic
// ============================================================

const CONTENT = {

  // ── ARRAYS ──────────────────────────────────────────────────
  'arrays/introduction': {
    explanation:`## What is an Array?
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
    complexity:[
      {op:'Access by index',best:'O(1)',avg:'O(1)',worst:'O(1)',space:'O(1)'},
      {op:'Search (linear)',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Insert at end',best:'O(1)',avg:'O(1)',worst:'O(n)*',space:'O(1)'},
      {op:'Insert at middle',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Delete',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
    ],
    realWorld:['Image pixels (2D RGB array)','Spreadsheet cells','Database rows/columns','Game boards','Audio samples'],
    keyPoints:['Zero-based indexing','O(1) access via address formula','Contiguous = cache-friendly','Dynamic arrays double capacity when full'],
    quiz:[
      {q:'Time complexity of accessing arr[i]?',opts:['O(n)','O(log n)','O(1)','O(n²)'],ans:2,exp:'Direct address calculation: base + i × size. Always O(1) regardless of array size.'},
      {q:'Why are arrays cache-friendly?',opts:['They are sorted','They use pointers','Contiguous memory — spatial locality','They use hashing'],ans:2,exp:'When CPU loads arr[i], it loads nearby memory into cache. Next accesses arr[i+1], arr[i+2] are already cached — very fast.'},
    ],
    codes:{
      cpp:`#include <iostream>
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
      java:`import java.util.ArrayList;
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
      python:`# 1D list
arr = [10, 20, 30, 40, 50]
print(arr, "Length:", len(arr))
print("First:", arr[0], "Last:", arr[-1])

# 2D list
matrix = [[1,2,3],[4,5,6],[7,8,9]]
for row in matrix:
    print(row)

# List comprehension
squares = [i**2 for i in range(1, 6)]
print("Squares:", squares)`,
    },
  },

  'arrays/traversal': {
    explanation:`## Array Traversal
Visit every element exactly once. Foundation of almost all array algorithms.

**Patterns:**
\`\`\`
Forward:  for i = 0 to n-1: process(arr[i])
Backward: for i = n-1 to 0: process(arr[i])
Step:     for i = 0 to n-1 step k: process(arr[i])
\`\`\`

**Common tasks:** Sum, Max/Min, Count, Filter, Transform

**Two-Pointer Traversal:** Use left and right pointers moving toward each other — useful for palindrome check, two sum, etc.`,
    complexity:[
      {op:'Traversal',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Find sum',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Find max/min',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
    ],
    realWorld:['Printing shopping cart','Total price calculation','Finding max score'],
    keyPoints:['Always O(n) — must visit every element','Forward: 0 to n-1','Backward: n-1 to 0','Track running values (sum, max) in a variable'],
    quiz:[
      {q:'Time complexity of traversing n elements?',opts:['O(1)','O(log n)','O(n)','O(n²)'],ans:2,exp:'Must visit each element once — n iterations = O(n).'},
    ],
    codes:{
      cpp:`#include <iostream>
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
      java:`public class Traversal {
    public static void main(String[] args) {
        int[] arr = {64,25,12,90,37,45,8,71};
        long sum=0; int max=Integer.MIN_VALUE, min=Integer.MAX_VALUE;
        for (int x : arr) { sum+=x; if(x>max)max=x; if(x<min)min=x; }
        System.out.println("Sum="+sum+" Max="+max+" Min="+min);
        System.out.printf("Avg=%.2f%n",(double)sum/arr.length);
    }
}`,
      python:`arr = [64,25,12,90,37,45,8,71]
print(f"Sum={sum(arr)} Max={max(arr)} Min={min(arr)}")
print(f"Avg={sum(arr)/len(arr):.2f}")
print("Evens:", [x for x in arr if x%2==0])
print("Backward:", arr[::-1])`,
    },
  },

  'arrays/insertion': {
    explanation:`## Array Insertion
**End:** O(1) — just append.\n**Middle/Beginning:** O(n) — must shift elements right.

**Shift right-to-left** (crucial — avoids overwriting):
\`\`\`
for i = n-1 down to k:
    arr[i+1] = arr[i]
arr[k] = val
\`\`\`

**Dynamic arrays** double capacity when full (amortized O(1) for push_back).`,
    complexity:[
      {op:'Insert at end',best:'O(1)',avg:'O(1)',worst:'O(n)*',space:'O(1)'},
      {op:'Insert at beginning',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Insert at k',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
    ],
    realWorld:['Shopping cart add item','Spreadsheet row insert','Sorted list insert'],
    keyPoints:['Shift RIGHT TO LEFT to avoid overwriting','End insertion O(1)','Middle/start O(n)','Dynamic arrays double capacity'],
    quiz:[
      {q:'Why shift right-to-left when inserting?',opts:['Faster','Avoids overwriting elements before moving them','Language requirement','Better cache'],ans:1,exp:'If we shift left-to-right, arr[k+1]=arr[k] overwrites arr[k+1] before we move it. Right-to-left preserves all values.'},
    ],
    codes:{
      cpp:`#include <iostream>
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
      java:`import java.util.*;
public class Insert {
    public static void main(String[] args) {
        ArrayList<Integer> a = new ArrayList<>(Arrays.asList(10,20,30,40,50));
        a.add(60);       // O(1)
        a.add(0, 5);     // O(n)
        a.add(3, 25);    // O(n)
        System.out.println(a);
    }
}`,
      python:`arr = [10,20,30,40,50]
arr.append(60)      # O(1)
arr.insert(0, 5)    # O(n)
arr.insert(3, 25)   # O(n)
print(arr)`,
    },
  },

  'arrays/deletion': {
    explanation:`## Array Deletion
**End:** O(1) — just decrement size.\n**Middle/Beginning:** O(n) — shift elements left.

**Shift left-to-right:**
\`\`\`
for i = k to n-2:
    arr[i] = arr[i+1]
n--
\`\`\`

Delete by value: find first (O(n)) then delete (O(n)).`,
    complexity:[
      {op:'Delete at end',best:'O(1)',avg:'O(1)',worst:'O(1)',space:'O(1)'},
      {op:'Delete at beginning',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Delete at k',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Delete by value',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
    ],
    realWorld:['Remove cart item','Delete spreadsheet row','Remove completed task'],
    keyPoints:['Shift LEFT TO RIGHT when deleting','End deletion O(1)','Size decreases by 1','Delete by value = search + delete'],
    quiz:[
      {q:'Direction of shift when deleting?',opts:['Right to left','Left to right','No shift needed','Both'],ans:1,exp:'Shift arr[k]=arr[k+1], arr[k+1]=arr[k+2]... Left-to-right fills the gap without overwriting unprocessed elements.'},
    ],
    codes:{
      cpp:`#include <iostream>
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
      java:`import java.util.*;
public class Delete {
    public static void main(String[] args) {
        ArrayList<Integer> a = new ArrayList<>(Arrays.asList(10,20,30,40,50,60));
        a.remove(0);                  // by index
        a.remove(Integer.valueOf(40)); // by value
        System.out.println(a);
    }
}`,
      python:`arr = [10,20,30,40,50,60]
arr.pop(0)      # delete first O(n)
arr.pop()       # delete last  O(1)
arr.remove(40)  # delete by value O(n)
print(arr)`,
    },
  },

  'arrays/searching': {
    explanation:`## Searching in Arrays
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
    complexity:[
      {op:'Linear Search',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Binary Search',best:'O(1)',avg:'O(log n)',worst:'O(log n)',space:'O(1)'},
    ],
    realWorld:['Ctrl+F find','Dictionary lookup','Database index search','Git bisect'],
    keyPoints:['Linear: any array, O(n)','Binary: sorted only, O(log n)','log₂(1024)=10 — only 10 steps!','Use lo+(hi-lo)/2 to avoid overflow'],
    quiz:[
      {q:'Max comparisons for binary search on 1024 elements?',opts:['1024','512','10','20'],ans:2,exp:'log₂(1024)=10. Each step halves the array.'},
      {q:'Can binary search work on unsorted array?',opts:['Yes','No'],ans:1,exp:'Binary search needs sorted order to correctly eliminate half the array each step.'},
    ],
    codes:{
      cpp:`#include <iostream>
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
      java:`public class Searching {
    static int linear(int[]a,int t){for(int i=0;i<a.length;i++)if(a[i]==t)return i;return -1;}
    static int binary(int[]a,int t){int lo=0,hi=a.length-1;while(lo<=hi){int m=lo+(hi-lo)/2;if(a[m]==t)return m;else if(a[m]<t)lo=m+1;else hi=m-1;}return -1;}
    public static void main(String[]args){
        int[]u={64,25,12,22,11,90,34}, s={5,12,18,23,34,42,56,67,78,90};
        System.out.println("Linear 22: "+linear(u,22));
        System.out.println("Binary 42: "+binary(s,42));
    }
}`,
      python:`def linear(arr,t):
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
print(f"Binary 42: index {binary(s,42)}")`,
    },
  },

  'arrays/prefix-sum': {
    explanation:`## Prefix Sum Technique
Build once O(n), query any range in O(1).

\`\`\`
prefix[0] = arr[0]
prefix[i] = prefix[i-1] + arr[i]

sum(l, r) = prefix[r] - prefix[l-1]   // l > 0
sum(0, r) = prefix[r]
\`\`\`

**Example:**
arr    = [3, 1, 4, 1, 5, 9, 2, 6]
prefix = [3, 4, 8, 9,14,23,25,31]
sum(2,5) = 23 - 4 = 19 = 4+1+5+9 ✓`,
    complexity:[
      {op:'Build prefix',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(n)'},
      {op:'Range sum query',best:'O(1)',avg:'O(1)',worst:'O(1)',space:'O(1)'},
    ],
    realWorld:['Database range aggregates','Image summed area table','Stock cumulative returns'],
    keyPoints:['Build once O(n), query O(1)','sum(l,r)=prefix[r]-prefix[l-1]','Handle l=0 as special case','Extends to 2D matrix'],
    quiz:[
      {q:'For arr=[1,2,3,4,5], what is prefix[3]?',opts:['4','6','10','3'],ans:2,exp:'prefix[3]=1+2+3+4=10'},
    ],
    codes:{
      cpp:`#include <iostream>
#include <vector>
using namespace std;
int main(){
    vector<int> a={3,1,4,1,5,9,2,6}; int n=a.size();
    vector<int> pre(n); pre[0]=a[0];
    for(int i=1;i<n;i++) pre[i]=pre[i-1]+a[i];
    auto sum=[&](int l,int r){return l==0?pre[r]:pre[r]-pre[l-1];};
    cout<<"sum(0,3)="<<sum(0,3)<<endl;
    cout<<"sum(2,5)="<<sum(2,5)<<endl;
    return 0;
}`,
      java:`public class PrefixSum {
    public static void main(String[]args){
        int[]a={3,1,4,1,5,9,2,6},n=new int[a.length];
        n[0]=a[0]; for(int i=1;i<a.length;i++)n[i]=n[i-1]+a[i];
        System.out.println("sum(2,5)="+(n[5]-n[1]));
    }
}`,
      python:`arr=[3,1,4,1,5,9,2,6]
pre=[0]*len(arr); pre[0]=arr[0]
for i in range(1,len(arr)): pre[i]=pre[i-1]+arr[i]
rsum=lambda l,r: pre[r] if l==0 else pre[r]-pre[l-1]
print(f"sum(0,3)={rsum(0,3)}")
print(f"sum(2,5)={rsum(2,5)}")`,
    },
  },

  'arrays/sliding-window': {
    explanation:`## Sliding Window
O(n) technique for subarray/substring problems. Maintain a window, slide it across.

**Fixed window (size k):**
\`\`\`
window_sum = sum of arr[0..k-1]
for i = k to n-1:
    window_sum += arr[i] - arr[i-k]
    update_answer(window_sum)
\`\`\`

**Variable window:**
\`\`\`
left = 0
for right in range(n):
    add arr[right] to window
    while window violates constraint:
        remove arr[left]; left++
    update_answer(right - left + 1)
\`\`\`

Each element enters window once and leaves once → O(n).`,
    complexity:[
      {op:'Fixed window O(n)',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Variable window',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Brute force',best:'O(n²)',avg:'O(n²)',worst:'O(n²)',space:'O(1)'},
    ],
    realWorld:['Network rate limiting','Moving average (finance)','Longest unique substring'],
    keyPoints:['O(n) vs O(n²) brute force','Fixed: add right, remove left','Variable: expand then shrink','Each element added/removed exactly once'],
    quiz:[
      {q:'Why is sliding window O(n)?',opts:['Uses sorting','Each element enters and leaves window once','Uses binary search','Uses hashing'],ans:1,exp:'Right pointer adds each element once. Left pointer removes each element once. Total = 2n operations = O(n).'},
    ],
    codes:{
      cpp:`#include <iostream>
#include <vector>
using namespace std;
int maxSumK(vector<int>& a, int k){
    int ws=0; for(int i=0;i<k;i++)ws+=a[i];
    int mx=ws;
    for(int i=k;i<a.size();i++){ws+=a[i]-a[i-k];mx=max(mx,ws);}
    return mx;
}
int longestSubarraySum(vector<int>&a,int t){
    int l=0,s=0,ml=0;
    for(int r=0;r<a.size();r++){s+=a[r];while(s>t)s-=a[l++];ml=max(ml,r-l+1);}
    return ml;
}
int main(){
    vector<int> a={2,1,5,1,3,2,7,4};
    cout<<"Max sum k=3: "<<maxSumK(a,3)<<endl;
    cout<<"Longest sum<=8: "<<longestSubarraySum(a,8)<<endl;
    return 0;
}`,
      java:`public class SlidingWindow {
    static int maxSumK(int[]a,int k){int ws=0;for(int i=0;i<k;i++)ws+=a[i];int mx=ws;for(int i=k;i<a.length;i++){ws+=a[i]-a[i-k];mx=Math.max(mx,ws);}return mx;}
    public static void main(String[]args){
        int[]a={2,1,5,1,3,2,7,4};
        System.out.println("Max sum k=3: "+maxSumK(a,3));
    }
}`,
      python:`def max_sum_k(arr, k):
    ws = sum(arr[:k]); mx = ws
    for i in range(k, len(arr)):
        ws += arr[i] - arr[i-k]; mx = max(mx, ws)
    return mx

def longest_le(arr, target):
    l=s=ml=0
    for r in range(len(arr)):
        s+=arr[r]
        while s>target: s-=arr[l]; l+=1
        ml=max(ml,r-l+1)
    return ml

a=[2,1,5,1,3,2,7,4]
print(f"Max sum k=3: {max_sum_k(a,3)}")
print(f"Longest sum<=8: {longest_le(a,8)}")`,
    },
  },

  // ── STACK ─────────────────────────────────────────────────────
  'stack/balanced-parentheses': {
    explanation:`## Balanced Parentheses
Classic stack problem. Check if brackets are properly nested.

**Algorithm:**
- Opening bracket → push to stack
- Closing bracket → pop from stack, check match
- End: stack must be empty

**Matching pairs:** () [] {}

\`\`\`
for c in s:
    if c in '([{': push(c)
    else:
        if stack empty: return False
        if stack.top() doesn't match c: return False
        pop()
return stack.isEmpty()
\`\`\``,
    complexity:[{op:'Check string',best:'O(1)',avg:'O(n)',worst:'O(n)',space:'O(n)'}],
    realWorld:['Compiler syntax check','XML/HTML validation','IDE bracket highlighting'],
    keyPoints:['Push opening brackets','On close: pop and verify match','Empty stack at end = balanced','Stack non-empty = unclosed'],
    quiz:[{q:'Is "([)]" balanced?',opts:['Yes','No'],ans:1,exp:'")" must match "[" (top of stack) but matches "(". Invalid!'}],
    codes:{
      cpp:`#include <iostream>
#include <stack>
using namespace std;
bool balanced(string s){
    stack<char>st;
    for(char c:s){
        if(c=='('||c=='['||c=='{')st.push(c);
        else{
            if(st.empty())return false;
            char t=st.top();st.pop();
            if((c==')'&&t!='(')||(c==']'&&t!='[')||(c=='}'&&t!='{'))return false;
        }
    }
    return st.empty();
}
int main(){
    for(string s:{"{[()]}","([)]","(()","{[]}"})
        cout<<s<<": "<<(balanced(s)?"VALID":"INVALID")<<endl;
}`,
      java:`import java.util.Stack;
public class Balanced {
    static boolean ok(String s){Stack<Character>st=new Stack<>();for(char c:s.toCharArray()){if("([{".indexOf(c)>=0)st.push(c);else{if(st.isEmpty())return false;char t=st.pop();if((c==')'&&t!='(')||(c==']'&&t!='[')||(c=='}'&&t!='{'))return false;}}return st.isEmpty();}
    public static void main(String[]a){for(String s:new String[]{"{[()]}","([)]","(()"}){System.out.println(s+": "+(ok(s)?"VALID":"INVALID"));}}
}`,
      python:`def balanced(s):
    stack=[]; pairs={')':'(',']':'[','}':'{'}
    for c in s:
        if c in '([{': stack.append(c)
        elif c in ')]}':
            if not stack or stack[-1]!=pairs[c]: return False
            stack.pop()
    return not stack
for s in ["{[()]}","([)]","(()","[]{}()"]:
    print(f"{s}: {'VALID' if balanced(s) else 'INVALID'}")`,
    },
  },

  // ── SORTING ───────────────────────────────────────────────────
  'sorting/bubble-sort': {
    explanation:`## Bubble Sort
Repeatedly compare and swap adjacent elements. Largest values "bubble" to the end.

\`\`\`
for i = 0 to n-2:
    for j = 0 to n-i-2:
        if arr[j] > arr[j+1]:
            swap(arr[j], arr[j+1])
\`\`\`

**Optimization:** If no swaps in a pass → array is sorted → break early.
Best case O(n) with this optimization.

**Stable:** Equal elements maintain relative order.`,
    complexity:[
      {op:'Best (sorted)',best:'O(n)',avg:'O(n)',worst:'O(n)',space:'O(1)'},
      {op:'Average',best:'O(n²)',avg:'O(n²)',worst:'O(n²)',space:'O(1)'},
      {op:'Worst (reverse)',best:'O(n²)',avg:'O(n²)',worst:'O(n²)',space:'O(1)'},
    ],
    realWorld:['Educational purposes','Nearly-sorted small arrays'],
    keyPoints:['O(n²) average — not for large data','O(1) space — in-place','Stable sort','Optimized: break if no swaps'],
    quiz:[{q:'After 1st pass of bubble sort, where is the largest element?',opts:['Index 0','Middle','Last index','Random'],ans:2,exp:'After each pass, the largest unsorted element bubbles to its correct final position at the end.'}],
    codes:{
      cpp:`#include <iostream>
#include <vector>
using namespace std;
void bubbleSort(vector<int>& a){
    int n=a.size();
    for(int i=0;i<n-1;i++){
        bool swapped=false;
        for(int j=0;j<n-i-1;j++)
            if(a[j]>a[j+1]){swap(a[j],a[j+1]);swapped=true;}
        if(!swapped)break; // optimization
    }
}
int main(){
    vector<int> a={64,34,25,12,22,11,90};
    bubbleSort(a);
    for(int x:a)cout<<x<<" ";
    return 0;
}`,
      java:`import java.util.Arrays;
public class BubbleSort {
    static void sort(int[]a){int n=a.length;for(int i=0;i<n-1;i++){boolean sw=false;for(int j=0;j<n-i-1;j++)if(a[j]>a[j+1]){int t=a[j];a[j]=a[j+1];a[j+1]=t;sw=true;}if(!sw)break;}}
    public static void main(String[]args){int[]a={64,34,25,12,22,11,90};sort(a);System.out.println(Arrays.toString(a));}
}`,
      python:`def bubble_sort(arr):
    n=len(arr)
    for i in range(n-1):
        swapped=False
        for j in range(n-i-1):
            if arr[j]>arr[j+1]:
                arr[j],arr[j+1]=arr[j+1],arr[j]; swapped=True
        if not swapped: break
    return arr
print(bubble_sort([64,34,25,12,22,11,90]))`,
    },
  },

  'sorting/merge-sort': {
    explanation:`## Merge Sort
Divide and Conquer. Split array in half, sort each half, merge.

\`\`\`
mergeSort(arr, l, r):
    if l >= r: return
    mid = (l + r) / 2
    mergeSort(arr, l, mid)
    mergeSort(arr, mid+1, r)
    merge(arr, l, mid, r)
\`\`\`

**Merge:** Compare left[i] and right[j], pick smaller, advance that pointer.

**Guaranteed O(n log n)** — unlike Quick Sort which is O(n²) worst case.
**Stable sort.** External sort for large files.`,
    complexity:[
      {op:'All cases',best:'O(n log n)',avg:'O(n log n)',worst:'O(n log n)',space:'O(n)'},
    ],
    realWorld:['Sorting large datasets','External sorting (databases)','Inversion count','Merge k sorted lists'],
    keyPoints:['O(n log n) guaranteed','Stable sort','O(n) extra space','Best for linked lists'],
    quiz:[{q:'What extra space does merge sort need?',opts:['O(1)','O(log n)','O(n)','O(n log n)'],ans:2,exp:'Merge step needs a temporary array of size n to hold merged result.'}],
    codes:{
      cpp:`#include <iostream>
#include <vector>
using namespace std;
void merge(vector<int>&a,int l,int m,int r){
    vector<int>L(a.begin()+l,a.begin()+m+1),R(a.begin()+m+1,a.begin()+r+1);
    int i=0,j=0,k=l;
    while(i<L.size()&&j<R.size())a[k++]=L[i]<=R[j]?L[i++]:R[j++];
    while(i<L.size())a[k++]=L[i++];
    while(j<R.size())a[k++]=R[j++];
}
void mergeSort(vector<int>&a,int l,int r){if(l<r){int m=(l+r)/2;mergeSort(a,l,m);mergeSort(a,m+1,r);merge(a,l,m,r);}}
int main(){vector<int>a={38,27,43,3,9,82,10};mergeSort(a,0,a.size()-1);for(int x:a)cout<<x<<" ";}`,
      java:`import java.util.*;
public class MergeSort {
    static void merge(int[]a,int l,int m,int r){int[]L=Arrays.copyOfRange(a,l,m+1),R=Arrays.copyOfRange(a,m+1,r+1);int i=0,j=0,k=l;while(i<L.length&&j<R.length)a[k++]=L[i]<=R[j]?L[i++]:R[j++];while(i<L.length)a[k++]=L[i++];while(j<R.length)a[k++]=R[j++];}
    static void sort(int[]a,int l,int r){if(l<r){int m=(l+r)/2;sort(a,l,m);sort(a,m+1,r);merge(a,l,m,r);}}
    public static void main(String[]args){int[]a={38,27,43,3,9,82,10};sort(a,0,a.length-1);System.out.println(Arrays.toString(a));}
}`,
      python:`def merge_sort(arr):
    if len(arr)<=1: return arr
    mid=len(arr)//2
    L,R=merge_sort(arr[:mid]),merge_sort(arr[mid:])
    res=[]; i=j=0
    while i<len(L) and j<len(R):
        if L[i]<=R[j]: res.append(L[i]); i+=1
        else: res.append(R[j]); j+=1
    return res+L[i:]+R[j:]
print(merge_sort([38,27,43,3,9,82,10]))`,
    },
  },

  // ── GRAPHS ───────────────────────────────────────────────────
  'graphs/bfs': {
    explanation:`## Breadth-First Search (BFS)
Explores graph level by level using a **Queue**. Finds shortest path in unweighted graphs.

\`\`\`
BFS(start):
    queue = [start]
    visited = {start}
    while queue not empty:
        node = queue.dequeue()
        process(node)
        for each neighbor of node:
            if not visited:
                visited.add(neighbor)
                queue.enqueue(neighbor)
\`\`\`

**Level order:** All nodes at distance 1, then 2, then 3...
**Shortest path:** First time BFS reaches a node = shortest path.`,
    complexity:[
      {op:'BFS traversal',best:'O(V+E)',avg:'O(V+E)',worst:'O(V+E)',space:'O(V)'},
    ],
    realWorld:['Shortest path in unweighted graph','Social network connections','Web crawler','GPS navigation'],
    keyPoints:['Uses Queue — FIFO','Visits level by level','Shortest path in unweighted graph','Mark visited before enqueuing'],
    quiz:[{q:'BFS uses which data structure?',opts:['Stack','Queue','Heap','Array'],ans:1,exp:'BFS uses a Queue (FIFO) to process nodes level by level.'}],
    codes:{
      cpp:`#include <iostream>
#include <vector>
#include <queue>
using namespace std;
void bfs(int src, int V, vector<vector<int>>& adj){
    vector<bool>vis(V,false);
    queue<int>q; q.push(src); vis[src]=true;
    cout<<"BFS: ";
    while(!q.empty()){
        int u=q.front();q.pop(); cout<<u<<" ";
        for(int v:adj[u]) if(!vis[v]){vis[v]=true;q.push(v);}
    }
    cout<<endl;
}
int main(){
    int V=6; vector<vector<int>>adj(V);
    auto ae=[&](int u,int v){adj[u].push_back(v);adj[v].push_back(u);};
    ae(0,1);ae(0,2);ae(1,3);ae(1,4);ae(2,5);
    bfs(0,V,adj);
}`,
      java:`import java.util.*;
public class BFS {
    public static void main(String[]a){
        int V=6; List<List<Integer>>adj=new ArrayList<>();
        for(int i=0;i<V;i++)adj.add(new ArrayList<>());
        int[][]edges={{0,1},{0,2},{1,3},{1,4},{2,5}};
        for(int[]e:edges){adj.get(e[0]).add(e[1]);adj.get(e[1]).add(e[0]);}
        boolean[]vis=new boolean[V]; Queue<Integer>q=new LinkedList<>();
        q.offer(0);vis[0]=true;
        System.out.print("BFS: ");
        while(!q.isEmpty()){int u=q.poll();System.out.print(u+" ");for(int v:adj.get(u))if(!vis[v]){vis[v]=true;q.offer(v);}}
    }
}`,
      python:`from collections import deque
def bfs(src, adj):
    vis=set([src]); q=deque([src]); res=[]
    while q:
        u=q.popleft(); res.append(u)
        for v in adj[u]:
            if v not in vis: vis.add(v); q.append(v)
    return res
adj={0:[1,2],1:[0,3,4],2:[0,5],3:[1],4:[1],5:[2]}
print("BFS:", bfs(0, adj))`,
    },
  },

  // ── DYNAMIC PROGRAMMING ───────────────────────────────────────
  'dp/knapsack': {
    explanation:`## 0/1 Knapsack Problem
Given n items with weights and values, pick items (each 0 or 1 times) to maximize value within capacity W.

**State:** dp[i][w] = max value using first i items with capacity w

**Recurrence:**
\`\`\`
if weights[i] > w:
    dp[i][w] = dp[i-1][w]  // can't take item i
else:
    dp[i][w] = max(dp[i-1][w],                    // skip item i
                   dp[i-1][w-weights[i]] + values[i]) // take item i
\`\`\`

**Base case:** dp[0][w] = 0 for all w

**Space optimization:** Use 1D array, iterate w from W to weights[i].`,
    complexity:[
      {op:'0/1 Knapsack',best:'O(nW)',avg:'O(nW)',worst:'O(nW)',space:'O(nW)'},
      {op:'Space optimized',best:'O(nW)',avg:'O(nW)',worst:'O(nW)',space:'O(W)'},
    ],
    realWorld:['Budget allocation','Resource scheduling','Cargo loading','Investment portfolio'],
    keyPoints:['Each item: take or skip','dp[i][w] = max value with i items capacity w','Iterate w backwards for 1D optimization','Unbounded knapsack: item reusable'],
    quiz:[{q:'0/1 Knapsack time complexity?',opts:['O(n)','O(nW)','O(n log n)','O(2ⁿ)'],ans:1,exp:'Two nested loops: n items × W capacity = O(nW) — pseudo-polynomial time.'}],
    codes:{
      cpp:`#include <iostream>
#include <vector>
using namespace std;
int knapsack(vector<int>&w,vector<int>&v,int W){
    int n=w.size();
    vector<vector<int>>dp(n+1,vector<int>(W+1,0));
    for(int i=1;i<=n;i++)
        for(int c=0;c<=W;c++){
            dp[i][c]=dp[i-1][c];
            if(w[i-1]<=c) dp[i][c]=max(dp[i][c],dp[i-1][c-w[i-1]]+v[i-1]);
        }
    return dp[n][W];
}
int main(){
    vector<int>weights={2,3,4,5},values={3,4,5,6};
    cout<<"Max value="<<knapsack(weights,values,8)<<endl;
}`,
      java:`public class Knapsack {
    static int knapsack(int[]w,int[]v,int W){int n=w.length;int[][]dp=new int[n+1][W+1];for(int i=1;i<=n;i++)for(int c=0;c<=W;c++){dp[i][c]=dp[i-1][c];if(w[i-1]<=c)dp[i][c]=Math.max(dp[i][c],dp[i-1][c-w[i-1]]+v[i-1]);}return dp[n][W];}
    public static void main(String[]args){System.out.println("Max="+knapsack(new int[]{2,3,4,5},new int[]{3,4,5,6},8));}
}`,
      python:`def knapsack(weights, values, W):
    n=len(weights)
    dp=[[0]*(W+1) for _ in range(n+1)]
    for i in range(1,n+1):
        for c in range(W+1):
            dp[i][c]=dp[i-1][c]
            if weights[i-1]<=c:
                dp[i][c]=max(dp[i][c],dp[i-1][c-weights[i-1]]+values[i-1])
    return dp[n][W]
print(f"Max value={knapsack([2,3,4,5],[3,4,5,6],8)}")`,
    },
  },

  // ── GRAPH ALGORITHMS (ADVANCED) ───────────────────────────────
  'graph-algorithms/dijkstra': {
    explanation:`## Dijkstra's Shortest Path
Finds shortest path from source to all vertices in weighted graph (non-negative weights).

**Algorithm (min-heap version):**
1. dist[src]=0, all others=∞
2. Min-heap: {dist, vertex}
3. Extract min (u), for each neighbor v:
   - If dist[u]+w(u,v) < dist[v]: update dist[v], add to heap

**Why non-negative?** Once extracted, distance is finalized. Negative edges could invalidate this.

**Time:** O((V+E) log V) with binary heap.`,
    complexity:[
      {op:'With min-heap',best:'O(V)',avg:'O((V+E)logV)',worst:'O((V+E)logV)',space:'O(V+E)'},
      {op:'Without heap (dense)',best:'O(V²)',avg:'O(V²)',worst:'O(V²)',space:'O(V)'},
    ],
    realWorld:['Google Maps','Network routing (OSPF)','GPS navigation','Social network shortest connection'],
    keyPoints:['Non-negative weights only','Greedy: finalize min-distance vertex','Min-heap for efficiency','Use Bellman-Ford for negative weights'],
    quiz:[{q:'Why does Dijkstra fail with negative edges?',opts:['Too slow','Greedy finalization wrong — negative edge later could give shorter path','Needs sorted edges','Doesn\'t exist'],ans:1,exp:'Once vertex extracted = distance finalized. But a later negative edge could reduce it — violating the greedy assumption.'}],
    codes:{
      cpp:`#include <iostream>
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
      java:`import java.util.*;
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
        adj.get(0).add(new int[]{4,1});adj.get(0).add(new int[]{2,2});adj.get(2).add(new int[]{1,1});adj.get(3).add(new int[]{2,4});
        int[]d=dijkstra(0,V,adj);for(int i=0;i<V;i++)System.out.println("0->"+i+"="+d[i]);
    }
}`,
      python:`import heapq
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
adj[0]+=[(4,1),(2,2)];adj[2]+=[(1,1),(8,3)];adj[3]+=[(2,4)]
d=dijkstra(0,V,adj)
for i,x in enumerate(d):print(f"0->{i}={x}")`,
    },
  },
};

export default CONTENT;
