// ============================================================
//  COMPLETE DSA CURRICULUM — BEGINNER → COMPETITIVE
// ============================================================

export const LEVELS = {
  beginner:     { id: 'beginner',     label: 'Beginner',     color: '#16a34a', light: '#f0fdf4', border: '#bbf7d0', icon: '🟢', order: 0 },
  intermediate: { id: 'intermediate', label: 'Intermediate', color: '#2563eb', light: '#eff6ff', border: '#bfdbfe', icon: '🔵', order: 1 },
  advanced:     { id: 'advanced',     label: 'Advanced',     color: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe', icon: '🟣', order: 2 },
  competitive:  { id: 'competitive',  label: 'Competitive',  color: '#dc2626', light: '#fef2f2', border: '#fecaca', icon: '🔴', order: 3 },
};

export const CURRICULUM = [
  // ══════════════════════════════════════════════════════════
  //  🟢 BEGINNER
  // ══════════════════════════════════════════════════════════
  {
    level: 'beginner', id: 'arrays', title: 'Arrays', icon: '📊', color: '#2563eb', light: '#eff6ff', border: '#bfdbfe',
    description: 'The most fundamental data structure — contiguous memory, O(1) access, the foundation of everything.',
    subtopics: [
      {
        id: 'introduction', title: 'Introduction', icon: '📌',
        explanation: `An array is a collection of elements stored at **contiguous memory locations**. Each element is identified by an index (0-based in most languages). Arrays are the foundation of computer science — understanding them deeply is essential.

**Memory Layout:** If array starts at address 1000 and stores integers (4 bytes each):
- arr[0] → address 1000
- arr[1] → address 1004  
- arr[2] → address 1008
- arr[i] → address 1000 + (i × 4)

This formula gives **O(1)** direct access to any element.

**Types of Arrays:**
- **1D Array:** Linear list → \`int arr[5] = {1,2,3,4,5}\`
- **2D Array:** Matrix/Grid → \`int grid[3][3]\`
- **Dynamic Array:** Resizes automatically (vector in C++, ArrayList in Java, list in Python)

**Key Characteristics:**
- Fixed size (static arrays) or dynamic (vectors/lists)
- Homogeneous — all elements same type
- Cache-friendly — contiguous memory improves performance
- Zero-indexed in C++, Java, Python`,
        complexity: [
          { op: 'Access by index', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Search (linear)', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Insert at end', best: 'O(1)', avg: 'O(1)', worst: 'O(n)*', space: 'O(1)' },
          { op: 'Insert at middle', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Delete', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Space (total)', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
        ],
        realWorld: ['Image pixels (2D array of RGB values)', 'Spreadsheet cells', 'Database rows/columns', 'Game boards and grids', 'Audio samples'],
        keyPoints: ['Zero-based indexing', 'Contiguous memory = O(1) access', 'Cache-friendly structure', 'Fixed size in static, dynamic in vectors'],
        quiz: [
          { q: 'What is the time complexity of accessing arr[i] in an array?', opts: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], ans: 2, exp: 'Arrays use base_address + i × element_size formula — direct memory calculation, always O(1).' },
          { q: 'Why are arrays cache-friendly?', opts: ['They are sorted', 'They use pointers', 'Elements are stored in contiguous memory', 'They use hash functions'], ans: 2, exp: 'Contiguous memory means when you access arr[i], the CPU loads nearby elements into cache automatically — spatial locality.' },
          { q: 'What is the index of the FIRST element in most languages?', opts: ['1', '-1', '0', 'n-1'], ans: 2, exp: 'Arrays are 0-indexed in C++, Java, and Python. The first element is arr[0], last is arr[n-1].' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    // Static array
    int arr[5] = {10, 20, 30, 40, 50};
    cout << "Static array: ";
    for (int i = 0; i < 5; i++) cout << arr[i] << " ";
    cout << endl;
    
    // Dynamic array (vector)
    vector<int> v = {1, 2, 3, 4, 5};
    v.push_back(6);  // O(1) amortized
    cout << "Dynamic array: ";
    for (int x : v) cout << x << " ";
    cout << endl;
    
    // 2D array
    int matrix[3][3] = {{1,2,3},{4,5,6},{7,8,9}};
    cout << "Matrix:" << endl;
    for (int i = 0; i < 3; i++) {
        for (int j = 0; j < 3; j++)
            cout << matrix[i][j] << " ";
        cout << endl;
    }
    
    // Memory address
    cout << "arr[0] address: " << arr << endl;
    cout << "arr[1] address: " << (arr+1) << endl;
    cout << "Difference: " << sizeof(int) << " bytes" << endl;
    return 0;
}`,
          java: `public class ArrayIntro {
    public static void main(String[] args) {
        // Static array
        int[] arr = {10, 20, 30, 40, 50};
        System.out.print("Array: ");
        for (int x : arr) System.out.print(x + " ");
        System.out.println();
        System.out.println("Length: " + arr.length);
        
        // 2D array
        int[][] matrix = {{1,2,3},{4,5,6},{7,8,9}};
        System.out.println("Matrix:");
        for (int[] row : matrix) {
            for (int val : row)
                System.out.print(val + " ");
            System.out.println();
        }
        
        // Dynamic array (ArrayList)
        java.util.ArrayList<Integer> list = new java.util.ArrayList<>();
        for (int i = 1; i <= 5; i++) list.add(i * 10);
        list.add(60);
        System.out.println("ArrayList: " + list);
        
        // Access by index
        System.out.println("Element at index 2: " + arr[2]);
        System.out.println("Last element: " + arr[arr.length - 1]);
    }
}`,
          python: `# 1D Array (list in Python)
arr = [10, 20, 30, 40, 50]
print(f"Array: {arr}")
print(f"Length: {len(arr)}")
print(f"First: {arr[0]}, Last: {arr[-1]}")

# Negative indexing (Python feature)
print(f"arr[-1] = {arr[-1]}  # last element")
print(f"arr[-2] = {arr[-2]}  # second to last")

# 2D Array (list of lists)
matrix = [[1,2,3],[4,5,6],[7,8,9]]
print("\\nMatrix:")
for row in matrix:
    print(row)

# Creating arrays
zeros = [0] * 5          # [0,0,0,0,0]
squares = [i**2 for i in range(1,6)]  # list comprehension
print(f"\\nZeros: {zeros}")
print(f"Squares: {squares}")

# Dynamic operations
arr.append(60)           # O(1) amortized
arr.insert(2, 25)        # O(n) - insert at index
print(f"After modifications: {arr}")`
        },
      },
      {
        id: 'traversal', title: 'Traversal', icon: '🚶',
        explanation: `**Array Traversal** means visiting every element of the array exactly once. It's the most basic operation and the building block for almost everything else.

**Types of Traversal:**

**1. Forward Traversal** — left to right (index 0 to n-1)
\`\`\`
for i = 0 to n-1:
    process(arr[i])
\`\`\`

**2. Backward Traversal** — right to left (index n-1 to 0)
\`\`\`
for i = n-1 to 0:
    process(arr[i])
\`\`\`

**3. Step Traversal** — skip elements (every 2nd, 3rd, etc.)
\`\`\`
for i = 0 to n-1 step 2:
    process(arr[i])
\`\`\`

**Common Traversal Operations:**
- **Sum:** Add all elements → O(n)
- **Max/Min:** Track maximum/minimum → O(n)
- **Count:** Count occurrences of value → O(n)
- **Print:** Display all elements → O(n)

Every traversal is **O(n)** time — you must visit each element at least once.`,
        complexity: [
          { op: 'Forward Traversal', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Find Sum', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Find Max/Min', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Count Occurrences', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Printing all items in a shopping cart', 'Calculating total price', 'Finding max score in leaderboard', 'Reading all pixels of an image'],
        keyPoints: ['Always O(n) — must visit every element', 'Forward: 0 to n-1', 'Backward: n-1 to 0', 'Track extra info (sum/max) in a variable'],
        quiz: [
          { q: 'What is the time complexity of traversing an array of n elements?', opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], ans: 2, exp: 'You must visit every element exactly once — n visits = O(n).' },
          { q: 'How do you find the maximum element in an unsorted array?', opts: ['Binary search — O(log n)', 'Traverse entire array tracking max — O(n)', 'Sort first — O(n log n)', 'Direct index access — O(1)'], ans: 1, exp: 'Without sorting, you must check every element. Traverse and track the maximum value found so far — O(n).' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <climits>
using namespace std;

int main() {
    vector<int> arr = {64, 25, 12, 90, 37, 45, 8, 71};
    int n = arr.size();
    
    // 1. Forward traversal
    cout << "Forward:  ";
    for (int i = 0; i < n; i++) cout << arr[i] << " ";
    cout << endl;
    
    // 2. Backward traversal
    cout << "Backward: ";
    for (int i = n - 1; i >= 0; i--) cout << arr[i] << " ";
    cout << endl;
    
    // 3. Sum
    long long sum = 0;
    for (int x : arr) sum += x;
    cout << "Sum: " << sum << endl;
    
    // 4. Average
    cout << "Average: " << (double)sum / n << endl;
    
    // 5. Max and Min
    int maxVal = INT_MIN, minVal = INT_MAX;
    int maxIdx = 0, minIdx = 0;
    for (int i = 0; i < n; i++) {
        if (arr[i] > maxVal) { maxVal = arr[i]; maxIdx = i; }
        if (arr[i] < minVal) { minVal = arr[i]; minIdx = i; }
    }
    cout << "Max: " << maxVal << " at index " << maxIdx << endl;
    cout << "Min: " << minVal << " at index " << minIdx << endl;
    
    // 6. Count occurrences
    vector<int> data = {3,1,4,1,5,9,2,6,5,3,5};
    int target = 5, count = 0;
    for (int x : data) if (x == target) count++;
    cout << target << " appears " << count << " times" << endl;
    
    // 7. Even/Odd separation
    cout << "Evens: ";
    for (int x : arr) if (x % 2 == 0) cout << x << " ";
    cout << endl;
    
    return 0;
}`,
          java: `public class ArrayTraversal {
    public static void main(String[] args) {
        int[] arr = {64, 25, 12, 90, 37, 45, 8, 71};
        int n = arr.length;
        
        // Forward
        System.out.print("Forward:  ");
        for (int i = 0; i < n; i++) System.out.print(arr[i] + " ");
        System.out.println();
        
        // Backward
        System.out.print("Backward: ");
        for (int i = n - 1; i >= 0; i--) System.out.print(arr[i] + " ");
        System.out.println();
        
        // Sum and Average
        long sum = 0;
        for (int x : arr) sum += x;
        System.out.println("Sum: " + sum);
        System.out.printf("Average: %.2f%n", (double)sum/n);
        
        // Max and Min
        int max = Integer.MIN_VALUE, min = Integer.MAX_VALUE;
        for (int x : arr) {
            if (x > max) max = x;
            if (x < min) min = x;
        }
        System.out.println("Max: " + max + ", Min: " + min);
        
        // Count even numbers
        long evenCount = 0;
        for (int x : arr) if (x % 2 == 0) evenCount++;
        System.out.println("Even count: " + evenCount);
    }
}`,
          python: `arr = [64, 25, 12, 90, 37, 45, 8, 71]
n = len(arr)

# Forward traversal
print("Forward: ", end="")
for x in arr:
    print(x, end=" ")
print()

# Backward traversal
print("Backward:", end=" ")
for x in reversed(arr):
    print(x, end=" ")
print()

# Sum and average
total = sum(arr)
print(f"Sum: {total}")
print(f"Average: {total/n:.2f}")

# Max and Min (manual)
max_val, min_val = arr[0], arr[0]
max_idx, min_idx = 0, 0
for i, x in enumerate(arr):
    if x > max_val: max_val, max_idx = x, i
    if x < min_val: min_val, min_idx = x, i
print(f"Max: {max_val} at index {max_idx}")
print(f"Min: {min_val} at index {min_idx}")

# Python shortcuts
print(f"Built-in max: {max(arr)}, min: {min(arr)}")

# Count occurrences
data = [3,1,4,1,5,9,2,6,5,3,5]
print(f"5 appears {data.count(5)} times")

# Filter evens
evens = [x for x in arr if x % 2 == 0]
print(f"Even numbers: {evens}")`
        },
      },
      {
        id: 'insertion', title: 'Insertion', icon: '➕',
        explanation: `**Insertion** adds a new element to an array. Where you insert determines the cost:

**1. Insert at End — O(1) amortized**
Simply place element at position n and increment size. Easy!
\`\`\`
arr[n] = newElement
n = n + 1
\`\`\`

**2. Insert at Beginning — O(n)**
Must shift ALL n elements one position right, then place new element at index 0.
\`\`\`
for i = n-1 downto 0:
    arr[i+1] = arr[i]    // shift right
arr[0] = newElement
n = n + 1
\`\`\`

**3. Insert at Position k — O(n)**
Shift elements from index k to n-1 one position right, then place at k.
\`\`\`
for i = n-1 downto k:
    arr[i+1] = arr[i]    // shift right
arr[k] = newElement
n = n + 1
\`\`\`

**Why O(n)?** In the worst case (insert at start), every element must move right. On average, n/2 elements shift.

**Dynamic Arrays (Vector):** When the array is full, it **doubles** its capacity (allocates new array, copies all elements). This doubling makes push_back O(1) **amortized**.`,
        complexity: [
          { op: 'Insert at end', best: 'O(1)', avg: 'O(1)', worst: 'O(n)*', space: 'O(1)' },
          { op: 'Insert at beginning', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Insert at position k', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Adding item to shopping cart', 'Inserting row in spreadsheet', 'Adding friend in sorted friend list', 'Inserting student in sorted roster'],
        keyPoints: ['End insertion is O(1)', 'Middle/Start requires shifting — O(n)', 'Shifting goes RIGHT to LEFT to avoid overwriting', 'Dynamic arrays double capacity when full'],
        quiz: [
          { q: 'Why must we shift elements RIGHT TO LEFT when inserting?', opts: ['It\'s faster', 'To avoid overwriting elements before copying them', 'It\'s a language rule', 'To maintain sorted order'], ans: 1, exp: 'If we shift left to right, arr[k+1]=arr[k] would overwrite arr[k] before we copy arr[k] to arr[k+1]. Right-to-left preserves values.' },
          { q: 'What is the time complexity of inserting at position 0 in an array of n elements?', opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], ans: 2, exp: 'All n elements must shift one position right to make room at index 0. That\'s n operations = O(n).' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
using namespace std;

// Insert into array at given position
void insertAt(vector<int>& arr, int pos, int val) {
    // Shift elements right from end to pos
    arr.push_back(0);  // make space
    for (int i = arr.size()-1; i > pos; i--)
        arr[i] = arr[i-1];  // shift right
    arr[pos] = val;
}

void print(const vector<int>& arr, const string& label) {
    cout << label << ": [";
    for (int i = 0; i < arr.size(); i++)
        cout << arr[i] << (i<arr.size()-1?", ":"");
    cout << "]" << endl;
}

int main() {
    vector<int> arr = {10, 20, 30, 40, 50};
    print(arr, "Original");
    
    // Insert at end — O(1)
    arr.push_back(60);
    print(arr, "After push_back(60)");
    
    // Insert at beginning — O(n)
    insertAt(arr, 0, 5);
    print(arr, "After insert 5 at index 0");
    
    // Insert at middle — O(n)
    insertAt(arr, 3, 25);
    print(arr, "After insert 25 at index 3");
    
    // Using vector insert
    auto it = arr.begin() + 2;
    arr.insert(it, 15);
    print(arr, "After insert 15 at index 2");
    
    cout << "\\nFinal size: " << arr.size() << endl;
    return 0;
}`,
          java: `import java.util.ArrayList;
import java.util.Arrays;

public class ArrayInsertion {
    static void insertAt(ArrayList<Integer> arr, int pos, int val) {
        arr.add(pos, val);  // built-in handles shifting
    }
    
    // Manual implementation for understanding
    static int[] insertManual(int[] arr, int n, int pos, int val) {
        int[] result = new int[n + 1];
        for (int i = 0; i < pos; i++) result[i] = arr[i];
        result[pos] = val;
        for (int i = pos; i < n; i++) result[i+1] = arr[i];
        return result;
    }
    
    public static void main(String[] args) {
        ArrayList<Integer> arr = new ArrayList<>(Arrays.asList(10, 20, 30, 40, 50));
        System.out.println("Original: " + arr);
        
        arr.add(60);            // Insert at end — O(1)
        System.out.println("push_back 60: " + arr);
        
        arr.add(0, 5);          // Insert at beginning — O(n)
        System.out.println("Insert 5 at 0: " + arr);
        
        arr.add(3, 25);         // Insert at middle — O(n)
        System.out.println("Insert 25 at 3: " + arr);
        
        // Manual array insertion
        int[] staticArr = {10, 20, 30, 40, 50};
        int[] result = insertManual(staticArr, 5, 2, 25);
        System.out.println("Manual insert 25 at 2: " + Arrays.toString(result));
    }
}`,
          python: `def insert_at(arr, pos, val):
    """Insert val at position pos — O(n)"""
    arr.insert(pos, val)  # Python handles shifting
    return arr

def insert_manual(arr, pos, val):
    """Manual insertion to understand shifting"""
    n = len(arr)
    arr.append(0)  # extend size
    # Shift elements right from end to pos
    for i in range(n, pos, -1):
        arr[i] = arr[i-1]
    arr[pos] = val
    return arr

arr = [10, 20, 30, 40, 50]
print(f"Original: {arr}")

# Insert at end — O(1) amortized
arr.append(60)
print(f"After append(60): {arr}")

# Insert at beginning — O(n)
arr.insert(0, 5)
print(f"After insert(0, 5): {arr}")

# Insert at middle — O(n)
arr.insert(3, 25)
print(f"After insert(3, 25): {arr}")

# Manual demo
arr2 = [10, 20, 30, 40, 50]
insert_manual(arr2, 2, 25)
print(f"Manual insert 25 at index 2: {arr2}")`
        },
      },
      {
        id: 'deletion', title: 'Deletion', icon: '🗑️',
        explanation: `**Deletion** removes an element from an array. Like insertion, the position determines the cost.

**1. Delete at End — O(1)**
Simply decrement size. The element is "logically" removed.
\`\`\`
n = n - 1   // size decreases
\`\`\`

**2. Delete at Beginning — O(n)**
Shift ALL elements one position left.
\`\`\`
for i = 0 to n-2:
    arr[i] = arr[i+1]   // shift left
n = n - 1
\`\`\`

**3. Delete at Position k — O(n)**
Shift elements from k+1 to n-1 one position left.
\`\`\`
for i = k to n-2:
    arr[i] = arr[i+1]   // shift left
n = n - 1
\`\`\`

**Delete by Value — O(n)**
First find the element (linear search O(n)), then delete it (shift O(n)).

**Important:** Unlike linked lists, we can't "remove" a node — we fill the gap by shifting. The data after the last valid index still exists in memory but is ignored.`,
        complexity: [
          { op: 'Delete at end', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Delete at beginning', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Delete at position k', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Delete by value', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Removing item from shopping cart', 'Deleting row from spreadsheet', 'Removing completed task from todo list'],
        keyPoints: ['End deletion is O(1)', 'Start/middle deletion requires shifting — O(n)', 'Shifting goes LEFT TO RIGHT when deleting', 'Size decreases by 1'],
        quiz: [
          { q: 'When deleting from the middle, which direction do we shift?', opts: ['Right to left', 'Left to right', 'No shifting needed', 'Both directions'], ans: 1, exp: 'After removing element at position k, we shift elements at k+1, k+2... left by one. Left-to-right order ensures no overwriting.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

void deleteAt(vector<int>& arr, int pos) {
    if (pos < 0 || pos >= arr.size()) return;
    // Shift left from pos
    for (int i = pos; i < arr.size()-1; i++)
        arr[i] = arr[i+1];
    arr.pop_back();
}

void deleteVal(vector<int>& arr, int val) {
    auto it = find(arr.begin(), arr.end(), val);
    if (it != arr.end()) arr.erase(it);
}

void print(const vector<int>& arr, const string& msg) {
    cout << msg << ": [";
    for (int i=0;i<arr.size();i++) cout<<arr[i]<<(i<arr.size()-1?",":"");
    cout << "]" << endl;
}

int main() {
    vector<int> arr = {10, 20, 30, 40, 50, 60};
    print(arr, "Original");
    
    deleteAt(arr, 0);      // delete first
    print(arr, "Delete index 0");
    
    deleteAt(arr, arr.size()-1);  // delete last
    print(arr, "Delete last");
    
    deleteAt(arr, 1);      // delete middle
    print(arr, "Delete index 1");
    
    deleteVal(arr, 40);    // delete by value
    print(arr, "Delete value 40");
    
    return 0;
}`,
          java: `import java.util.ArrayList;
import java.util.Arrays;

public class ArrayDeletion {
    public static void main(String[] args) {
        ArrayList<Integer> arr = new ArrayList<>(Arrays.asList(10,20,30,40,50,60));
        System.out.println("Original: " + arr);
        
        arr.remove(0);                    // delete by index
        System.out.println("Remove index 0: " + arr);
        
        arr.remove(arr.size()-1);         // delete last
        System.out.println("Remove last: " + arr);
        
        arr.remove(Integer.valueOf(40));  // delete by value
        System.out.println("Remove value 40: " + arr);
        
        // Manual implementation
        int[] a = {10,20,30,40,50};
        int pos = 2, n = a.length;
        for (int i = pos; i < n-1; i++) a[i] = a[i+1];
        n--;
        System.out.print("Manual delete at 2: ");
        for (int i = 0; i < n; i++) System.out.print(a[i]+" ");
        System.out.println();
    }
}`,
          python: `arr = [10, 20, 30, 40, 50, 60]
print(f"Original: {arr}")

# Delete by index
arr.pop(0)           # delete first — O(n)
print(f"After pop(0): {arr}")

arr.pop()            # delete last — O(1)
print(f"After pop(): {arr}")

arr.pop(1)           # delete at index 1 — O(n)
print(f"After pop(1): {arr}")

arr.remove(40)       # delete by value — O(n)
print(f"After remove(40): {arr}")

# Manual implementation
def delete_at(arr, pos):
    n = len(arr)
    for i in range(pos, n-1):
        arr[i] = arr[i+1]   # shift left
    arr.pop()               # remove last (now duplicate)
    return arr

arr2 = [10, 20, 30, 40, 50]
print(f"\\nManual delete at index 2: {delete_at(arr2, 2)}")`
        },
      },
      {
        id: 'searching', title: 'Searching', icon: '🔍',
        explanation: `**Searching** finds whether a value exists in an array and where. Two fundamental approaches:

**Linear Search — O(n):**
Check each element one by one from start. Works on any array (sorted or unsorted).
\`\`\`
for i = 0 to n-1:
    if arr[i] == target: return i
return -1   // not found
\`\`\`

**Binary Search — O(log n):**
Only works on **sorted** arrays. Repeatedly halve the search space.
\`\`\`
lo = 0, hi = n-1
while lo <= hi:
    mid = (lo + hi) / 2
    if arr[mid] == target: return mid
    if arr[mid] < target: lo = mid + 1
    else: hi = mid - 1
return -1
\`\`\`

**Why is Binary Search O(log n)?**
Each step eliminates half the remaining elements:
- n=1024 → 512 → 256 → ... → 1 (10 steps)
- n=1,000,000 → max 20 steps!

**The Power:** 1 billion elements, Binary Search needs max **30 comparisons**. Linear Search needs up to 1 billion.`,
        complexity: [
          { op: 'Linear Search', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Binary Search', best: 'O(1)', avg: 'O(log n)', worst: 'O(log n)', space: 'O(1)' },
        ],
        realWorld: ['ctrl+F find in document', 'Dictionary lookup', 'Database index search', 'Git bisect for bug finding'],
        keyPoints: ['Linear works on unsorted — O(n)', 'Binary needs sorted — O(log n)', 'Binary is exponentially faster for large data', 'Always use lo+(hi-lo)/2 to avoid integer overflow'],
        quiz: [
          { q: 'For binary search on 1024 elements, how many maximum comparisons?', opts: ['1024', '512', '10', '20'], ans: 2, exp: 'log₂(1024) = 10. Binary search halves the array each step, so max 10 comparisons for 1024 elements.' },
          { q: 'Can Binary Search work on unsorted array?', opts: ['Yes always', 'No, requires sorted array', 'Yes with modifications', 'Only for integers'], ans: 1, exp: 'Binary Search relies on the sorted property to eliminate half the array each step. On unsorted data, it gives wrong results.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int linearSearch(const vector<int>& arr, int target) {
    for (int i = 0; i < arr.size(); i++)
        if (arr[i] == target) return i;
    return -1;
}

int binarySearch(const vector<int>& arr, int target) {
    int lo = 0, hi = arr.size() - 1;
    while (lo <= hi) {
        int mid = lo + (hi - lo) / 2;  // avoids overflow
        if (arr[mid] == target) return mid;
        else if (arr[mid] < target) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int binarySearchRecursive(const vector<int>& arr, int lo, int hi, int target) {
    if (lo > hi) return -1;
    int mid = lo + (hi - lo) / 2;
    if (arr[mid] == target) return mid;
    if (arr[mid] < target) return binarySearchRecursive(arr, mid+1, hi, target);
    return binarySearchRecursive(arr, lo, mid-1, target);
}

int main() {
    vector<int> unsorted = {64, 25, 12, 22, 11, 90, 34};
    vector<int> sorted   = {5, 12, 18, 23, 34, 42, 56, 67, 78, 90};
    
    // Linear Search
    cout << "=== Linear Search ===" << endl;
    int idx = linearSearch(unsorted, 22);
    cout << "Search 22 in unsorted: index " << idx << endl;
    idx = linearSearch(unsorted, 100);
    cout << "Search 100 in unsorted: " << (idx==-1?"not found":"found") << endl;
    
    // Binary Search
    cout << "\\n=== Binary Search (sorted array) ===" << endl;
    idx = binarySearch(sorted, 42);
    cout << "Search 42: index " << idx << endl;
    idx = binarySearch(sorted, 100);
    cout << "Search 100: " << (idx==-1?"not found":"found") << endl;
    
    // Recursive binary search
    idx = binarySearchRecursive(sorted, 0, sorted.size()-1, 23);
    cout << "Recursive search 23: index " << idx << endl;
    
    // STL binary search
    cout << "STL binary_search 56: " << (binary_search(sorted.begin(), sorted.end(), 56)?"found":"not found") << endl;
    
    return 0;
}`,
          java: `import java.util.Arrays;

public class ArraySearching {
    static int linearSearch(int[] arr, int target) {
        for (int i = 0; i < arr.length; i++)
            if (arr[i] == target) return i;
        return -1;
    }
    
    static int binarySearch(int[] arr, int target) {
        int lo = 0, hi = arr.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (arr[mid] == target) return mid;
            else if (arr[mid] < target) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
    
    public static void main(String[] args) {
        int[] unsorted = {64, 25, 12, 22, 11, 90, 34};
        int[] sorted   = {5, 12, 18, 23, 34, 42, 56, 67, 78, 90};
        
        System.out.println("Linear Search for 22: index " + linearSearch(unsorted, 22));
        System.out.println("Binary Search for 42: index " + binarySearch(sorted, 42));
        System.out.println("Binary Search for 100: " + (binarySearch(sorted,100)==-1?"not found":"found"));
        
        // Java built-in
        System.out.println("Arrays.binarySearch for 56: " + Arrays.binarySearch(sorted, 56));
    }
}`,
          python: `def linear_search(arr, target):
    for i, val in enumerate(arr):
        if val == target:
            return i
    return -1

def binary_search(arr, target):
    lo, hi = 0, len(arr) - 1
    steps = 0
    while lo <= hi:
        steps += 1
        mid = (lo + hi) // 2
        if arr[mid] == target:
            print(f"  Found in {steps} step(s)!")
            return mid
        elif arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1

def binary_search_recursive(arr, lo, hi, target):
    if lo > hi: return -1
    mid = (lo + hi) // 2
    if arr[mid] == target: return mid
    if arr[mid] < target: return binary_search_recursive(arr, mid+1, hi, target)
    return binary_search_recursive(arr, lo, mid-1, target)

unsorted = [64, 25, 12, 22, 11, 90, 34]
sorted_arr = [5, 12, 18, 23, 34, 42, 56, 67, 78, 90]

print("=== Linear Search ===")
print(f"Search 22: index {linear_search(unsorted, 22)}")
print(f"Search 100: {'not found' if linear_search(unsorted,100)==-1 else 'found'}")

print("\\n=== Binary Search ===")
print(f"Search 42:", end=" ")
print(f"index {binary_search(sorted_arr, 42)}")

print(f"Search 23 recursive: index {binary_search_recursive(sorted_arr, 0, len(sorted_arr)-1, 23)}")

# Python built-in
import bisect
idx = bisect.bisect_left(sorted_arr, 56)
print(f"bisect found 56 at: {idx}")`
        },
      },
      {
        id: 'prefix-sum', title: 'Prefix Sum', icon: '➕',
        explanation: `**Prefix Sum** (also called cumulative sum) is a technique that pre-processes an array to answer **range sum queries in O(1)** instead of O(n).

**Build the prefix sum array:**
\`\`\`
prefix[0] = arr[0]
prefix[i] = prefix[i-1] + arr[i]
\`\`\`

**Answer range query [l, r] in O(1):**
\`\`\`
sum(l, r) = prefix[r] - prefix[l-1]  (if l > 0)
sum(0, r) = prefix[r]
\`\`\`

**Example:**
\`\`\`
arr    = [3, 1, 4, 1, 5, 9, 2, 6]
prefix = [3, 4, 8, 9, 14, 23, 25, 31]

sum(2,5) = prefix[5] - prefix[1] = 23 - 4 = 19
= arr[2]+arr[3]+arr[4]+arr[5] = 4+1+5+9 = 19 ✓
\`\`\`

**Without prefix sum:** Every range query needs O(n) traversal.
**With prefix sum:** Build once O(n), query forever in O(1).

**2D Prefix Sum:** For matrix range queries — row and column prefix sums.`,
        complexity: [
          { op: 'Build prefix array', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
          { op: 'Range sum query', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Without prefix sum', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Database aggregate queries', 'Image processing (summed area table)', 'Stock cumulative returns', 'Competitive programming range queries'],
        keyPoints: ['Pre-process once O(n), query O(1)', 'sum(l,r) = prefix[r] - prefix[l-1]', 'Handle l=0 as special case', 'Extends to 2D for matrix queries'],
        quiz: [
          { q: 'What is the time complexity of a range sum query using prefix sums?', opts: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], ans: 2, exp: 'After building the prefix array, any range sum [l,r] = prefix[r] - prefix[l-1] — just one subtraction = O(1).' },
          { q: 'For arr=[1,2,3,4,5], what is prefix[3]?', opts: ['4', '6', '10', '3'], ans: 2, exp: 'prefix[3] = arr[0]+arr[1]+arr[2]+arr[3] = 1+2+3+4 = 10.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
using namespace std;

int main() {
    vector<int> arr = {3, 1, 4, 1, 5, 9, 2, 6};
    int n = arr.size();
    
    // Build prefix sum
    vector<int> prefix(n);
    prefix[0] = arr[0];
    for (int i = 1; i < n; i++)
        prefix[i] = prefix[i-1] + arr[i];
    
    cout << "Array:  ";
    for (int x : arr) cout << x << " ";
    cout << endl;
    cout << "Prefix: ";
    for (int x : prefix) cout << x << " ";
    cout << endl;
    
    // Range sum query: O(1)
    auto rangeSum = [&](int l, int r) {
        return l == 0 ? prefix[r] : prefix[r] - prefix[l-1];
    };
    
    cout << "sum(0,3) = " << rangeSum(0,3) << endl;  // 3+1+4+1=9
    cout << "sum(2,5) = " << rangeSum(2,5) << endl;  // 4+1+5+9=19
    cout << "sum(1,6) = " << rangeSum(1,6) << endl;  // 1+4+1+5+9+2=22
    
    // Multiple queries — all O(1)!
    cout << "\\nMultiple O(1) queries:" << endl;
    cout << "sum(0,7) = " << rangeSum(0,7) << endl;
    cout << "sum(4,7) = " << rangeSum(4,7) << endl;
    
    // Find subarray with max sum using prefix
    int maxSum = INT_MIN;
    for (int i = 0; i < n; i++)
        for (int j = i; j < n; j++)
            maxSum = max(maxSum, rangeSum(i,j));
    cout << "Max subarray sum: " << maxSum << endl;
    
    return 0;
}`,
          java: `public class PrefixSum {
    static int[] buildPrefix(int[] arr) {
        int n = arr.length;
        int[] prefix = new int[n];
        prefix[0] = arr[0];
        for (int i = 1; i < n; i++)
            prefix[i] = prefix[i-1] + arr[i];
        return prefix;
    }
    
    static int rangeSum(int[] prefix, int l, int r) {
        return l == 0 ? prefix[r] : prefix[r] - prefix[l-1];
    }
    
    public static void main(String[] args) {
        int[] arr = {3, 1, 4, 1, 5, 9, 2, 6};
        int[] prefix = buildPrefix(arr);
        
        System.out.println("sum(0,3) = " + rangeSum(prefix, 0, 3));
        System.out.println("sum(2,5) = " + rangeSum(prefix, 2, 5));
        System.out.println("sum(1,6) = " + rangeSum(prefix, 1, 6));
        
        // Number of subarrays with sum = k
        int k = 10, count = 0;
        java.util.HashMap<Integer, Integer> map = new java.util.HashMap<>();
        map.put(0, 1);
        int runSum = 0;
        for (int x : arr) {
            runSum += x;
            count += map.getOrDefault(runSum - k, 0);
            map.put(runSum, map.getOrDefault(runSum, 0) + 1);
        }
        System.out.println("Subarrays with sum " + k + ": " + count);
    }
}`,
          python: `arr = [3, 1, 4, 1, 5, 9, 2, 6]
n = len(arr)

# Build prefix sum — O(n)
prefix = [0] * n
prefix[0] = arr[0]
for i in range(1, n):
    prefix[i] = prefix[i-1] + arr[i]

print(f"Array:  {arr}")
print(f"Prefix: {prefix}")

# Range sum query — O(1)
def range_sum(l, r):
    return prefix[r] if l == 0 else prefix[r] - prefix[l-1]

print(f"\\nsum(0,3) = {range_sum(0,3)}")  # 3+1+4+1=9
print(f"sum(2,5) = {range_sum(2,5)}")  # 4+1+5+9=19
print(f"sum(1,6) = {range_sum(1,6)}")  # 1+4+1+5+9+2=22

# Python cumulative sum with itertools
import itertools
cumsum = list(itertools.accumulate(arr))
print(f"\\nitertools accumulate: {cumsum}")

# Count subarrays with sum = k
def count_subarrays_sum_k(arr, k):
    count, running_sum = 0, 0
    seen = {0: 1}
    for x in arr:
        running_sum += x
        count += seen.get(running_sum - k, 0)
        seen[running_sum] = seen.get(running_sum, 0) + 1
    return count

print(f"Subarrays with sum=10: {count_subarrays_sum_k(arr, 10)}")`
        },
      },
      {
        id: 'sliding-window', title: 'Sliding Window (Basic)', icon: '🪟',
        explanation: `**Sliding Window** is a technique to find subarrays/substrings satisfying a condition in O(n) instead of O(n²).

**Idea:** Instead of recomputing the sum for every subarray from scratch, maintain a "window" and slide it across the array.

**Fixed-Size Window (size k):**
\`\`\`
window_sum = sum of first k elements
for i = k to n-1:
    window_sum += arr[i]      // add new element (right)
    window_sum -= arr[i-k]    // remove old element (left)
    update answer
\`\`\`
Each slide: one add + one subtract = O(1) per step → O(n) total.

**Variable-Size Window:**
Expand right, shrink left when condition violated.
\`\`\`
left = 0
for right = 0 to n-1:
    window.add(arr[right])
    while window violates condition:
        window.remove(arr[left])
        left++
    update answer
\`\`\`

**When to use Sliding Window:**
- Contiguous subarray problems
- Fixed or variable window size
- Optimization: max/min sum, longest/shortest subarray`,
        complexity: [
          { op: 'Fixed window traversal', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Variable window', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Brute force (no window)', best: 'O(n²)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
        ],
        realWorld: ['Network rate limiting (requests per second)', 'Moving average in finance', 'Longest unique substring for password rules', 'Max traffic in time window'],
        keyPoints: ['O(n) vs O(n²) brute force', 'Fixed window: add right, remove left', 'Variable window: expand/shrink as needed', 'Each element enters and leaves window exactly once'],
        quiz: [
          { q: 'Why is Sliding Window O(n) instead of O(n²)?', opts: ['It uses sorting', 'Each element is added and removed from window exactly once', 'It uses binary search', 'It uses hashing'], ans: 1, exp: 'Each element enters the window once (right pointer) and leaves once (left pointer). Total operations = 2n = O(n).' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <algorithm>
#include <deque>
using namespace std;

// Max sum subarray of size k — O(n)
int maxSumFixed(const vector<int>& arr, int k) {
    int n = arr.size();
    int windowSum = 0;
    for (int i = 0; i < k; i++) windowSum += arr[i];
    int maxSum = windowSum;
    for (int i = k; i < n; i++) {
        windowSum += arr[i] - arr[i-k];  // slide window
        maxSum = max(maxSum, windowSum);
    }
    return maxSum;
}

// Longest subarray with sum <= target — variable window
int longestSubarraySum(const vector<int>& arr, int target) {
    int left = 0, sum = 0, maxLen = 0;
    for (int right = 0; right < arr.size(); right++) {
        sum += arr[right];
        while (sum > target) sum -= arr[left++];
        maxLen = max(maxLen, right - left + 1);
    }
    return maxLen;
}

// Maximum in each window of size k using deque — O(n)
vector<int> maxInWindows(const vector<int>& arr, int k) {
    deque<int> dq;  // stores indices
    vector<int> result;
    for (int i = 0; i < arr.size(); i++) {
        while (!dq.empty() && dq.front() < i-k+1) dq.pop_front();
        while (!dq.empty() && arr[dq.back()] < arr[i]) dq.pop_back();
        dq.push_back(i);
        if (i >= k-1) result.push_back(arr[dq.front()]);
    }
    return result;
}

int main() {
    vector<int> arr = {2, 1, 5, 1, 3, 2, 7, 4};
    
    cout << "Max sum of window size 3: " << maxSumFixed(arr, 3) << endl;
    cout << "Longest subarray with sum<=8: " << longestSubarraySum(arr, 8) << endl;
    
    vector<int> maxWin = maxInWindows(arr, 3);
    cout << "Max in each window of size 3: ";
    for (int x : maxWin) cout << x << " ";
    cout << endl;
    return 0;
}`,
          java: `import java.util.*;

public class SlidingWindow {
    // Max sum of fixed window size k
    static int maxSumFixed(int[] arr, int k) {
        int windowSum = 0;
        for (int i = 0; i < k; i++) windowSum += arr[i];
        int maxSum = windowSum;
        for (int i = k; i < arr.length; i++) {
            windowSum += arr[i] - arr[i-k];
            maxSum = Math.max(maxSum, windowSum);
        }
        return maxSum;
    }
    
    // Longest subarray with all elements <= limit
    static int longestValid(int[] arr, int limit) {
        int left = 0, maxLen = 0, windowMax = 0;
        for (int right = 0; right < arr.length; right++) {
            windowMax = Math.max(windowMax, arr[right]);
            while (windowMax > limit) {
                if (arr[left] == windowMax) windowMax = 0;
                left++;
            }
            maxLen = Math.max(maxLen, right - left + 1);
        }
        return maxLen;
    }
    
    public static void main(String[] args) {
        int[] arr = {2, 1, 5, 1, 3, 2, 7, 4};
        System.out.println("Max sum window k=3: " + maxSumFixed(arr, 3));
        System.out.println("Longest subarray sum<=8: " + 
            longestValid(arr, 7));
    }
}`,
          python: `from collections import deque

arr = [2, 1, 5, 1, 3, 2, 7, 4]

# Fixed window: max sum of size k — O(n)
def max_sum_fixed(arr, k):
    window_sum = sum(arr[:k])
    max_sum = window_sum
    for i in range(k, len(arr)):
        window_sum += arr[i] - arr[i-k]  # slide window
        max_sum = max(max_sum, window_sum)
    return max_sum

# Variable window: smallest subarray with sum >= target
def smallest_subarray_sum(arr, target):
    left = 0
    curr_sum = 0
    min_len = float('inf')
    for right in range(len(arr)):
        curr_sum += arr[right]
        while curr_sum >= target:
            min_len = min(min_len, right - left + 1)
            curr_sum -= arr[left]
            left += 1
    return min_len if min_len != float('inf') else 0

# Max in each window of size k using deque — O(n)
def max_in_windows(arr, k):
    dq = deque()  # stores indices
    result = []
    for i, val in enumerate(arr):
        while dq and dq[0] < i - k + 1:
            dq.popleft()
        while dq and arr[dq[-1]] < val:
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            result.append(arr[dq[0]])
    return result

print(f"Max sum window k=3: {max_sum_fixed(arr, 3)}")
print(f"Smallest subarray with sum>=10: {smallest_subarray_sum(arr, 10)}")
print(f"Max in each window k=3: {max_in_windows(arr, 3)}")`
        },
      },
    ],
  },

  // ── Strings ─────────────────────────────────────────────────
  {
    level: 'beginner', id: 'strings', title: 'Strings', icon: '📝', color: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe',
    description: 'Sequences of characters — immutable in some languages, the foundation of text processing.',
    subtopics: [
      {
        id: 'string-operations', title: 'String Operations', icon: '⚙️',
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
          { op: 'Access char at index', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Length', best: 'O(1)', avg: 'O(1)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Concatenation', best: 'O(n)', avg: 'O(n+m)', worst: 'O(n+m)', space: 'O(n+m)' },
          { op: 'Substring', best: 'O(1)', avg: 'O(k)', worst: 'O(k)', space: 'O(k)' },
          { op: 'Reverse', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Text editors', 'URL parsing', 'JSON/XML processing', 'Password validation', 'Search engines'],
        keyPoints: ['Strings are char arrays under the hood', 'Immutable in Java/Python — creates new string on change', 'Use StringBuilder for O(n) concatenation in loops', 'ASCII: A=65, a=97, 0=48'],
        quiz: [
          { q: 'Why is repeated string concatenation in Java O(n²)?', opts: ['Java is slow', 'Each + creates a new string object, copying all previous chars', 'Memory is limited', 'Strings are sorted'], ans: 1, exp: 'Java strings are immutable. Each concatenation creates a new string, copying all existing characters. n concatenations = O(1+2+...+n) = O(n²). Use StringBuilder!' },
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
        },
      },
      {
        id: 'palindrome', title: 'Palindrome', icon: '🔁',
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
          { op: 'Check palindrome (2 ptr)', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Check palindrome (reverse)', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
          { op: 'Longest palindrome substring', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)' },
        ],
        realWorld: ['DNA sequence analysis (palindromic sequences)', 'Data validation', 'Word games', 'Cryptography'],
        keyPoints: ['Two-pointer is O(n) space O(1)', 'Expand-around-center for longest palindrome', 'Ignore case and spaces for phrase palindromes', 'Even and odd length palindromes differ'],
        quiz: [
          { q: 'What is the time complexity of checking if a string is a palindrome using two pointers?', opts: ['O(1)', 'O(n)', 'O(n²)', 'O(log n)'], ans: 1, exp: 'Two pointers start at ends and meet in the middle — at most n/2 comparisons = O(n).' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <string>
#include <algorithm>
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
        },
      },
      {
        id: 'frequency-counting', title: 'Frequency Counting', icon: '📊',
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
          { op: 'Build frequency map', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(k)' },
          { op: 'Lookup frequency', best: 'O(1)', avg: 'O(1)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Find most frequent', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(k)' },
        ],
        realWorld: ['Word frequency in search engines', 'Character count for compression', 'Analytics dashboards', 'Spam detection', 'Recommendation systems'],
        keyPoints: ['Use HashMap for general counting — O(n)', 'Use int[256] for characters — O(1) space effectively', 'Anagram: same frequency map', 'First unique: traverse and check freq=1'],
        quiz: [
          { q: 'How do you check if two strings are anagrams in O(n)?', opts: ['Sort both — O(n log n)', 'Nested loops — O(n²)', 'Frequency count each — O(n)', 'Compare length — O(1)'], ans: 2, exp: 'Count character frequencies of both strings. If all frequencies match, they are anagrams. O(n) time, O(1) space for fixed alphabet.' },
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
        },
      },
    ],
  },
];

// Helper to get all topics flat
export function getAllSubtopics() {
  const result = [];
  for (const topic of CURRICULUM) {
    for (const sub of topic.subtopics) {
      result.push({ ...sub, topicId: topic.id, topicTitle: topic.title, level: topic.level, topicColor: topic.color, topicLight: topic.light, topicIcon: topic.icon });
    }
  }
  return result;
}

// Get topic by id
export function getTopic(topicId) {
  return CURRICULUM.find(t => t.id === topicId);
}

// Get subtopic
export function getSubtopic(topicId, subtopicId) {
  const topic = getTopic(topicId);
  if (!topic) return null;
  return topic.subtopics.find(s => s.id === subtopicId);
}

export default CURRICULUM;
