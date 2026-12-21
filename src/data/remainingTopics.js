// ============================================================
//  REMAINING TOPICS — Linked Lists → Competitive
//  Each topic has full subtopics with explanation, complexity,
//  code in C++/Java/Python, real-world uses, quiz
// ============================================================

import { CURRICULUM as BASE } from './curriculum';
import CURRICULUM_BASE from './curriculum';

const REMAINING = [
  // ── Linked Lists ────────────────────────────────────────────
  {
    level: 'beginner', id: 'linked-lists', title: 'Linked Lists', icon: '🔗', color: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe',
    description: 'Dynamic node-based structures where each element points to the next.',
    subtopics: [
      { id: 'singly-linked-list', title: 'Singly Linked List', icon: '→',
        explanation: `A **Singly Linked List** consists of nodes where each node has:\n- **data**: the value stored\n- **next**: pointer to the next node\n\nThe last node points to **NULL**.\n\n**Memory Layout:**\n\`\`\`\nHEAD → [10|→] → [25|→] → [37|→] → [48|NULL]\n\`\`\`\n\n**vs Array:**\n| Feature | Array | Linked List |\n|---------|-------|-------------|\n| Memory | Contiguous | Scattered |\n| Access | O(1) | O(n) |\n| Insert Head | O(n) | O(1) |\n| Insert Tail | O(1) | O(n) |\n| Size | Fixed/Resizable | Dynamic |\n\n**Advantages:** Dynamic size, O(1) insert/delete at head\n**Disadvantages:** No random access, extra memory for pointers, not cache-friendly`,
        complexity: [
          { op: 'Insert at head', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Insert at tail', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Search', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Delete head', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Delete by value', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Browser history', 'Music playlist', 'Undo functionality', 'Memory allocator free lists'],
        keyPoints: ['HEAD pointer to first node', 'Last node → NULL', 'No random access — must traverse', 'O(1) insert/delete at head'],
        quiz: [
          { q: 'What is the time complexity of accessing the nth node in a singly linked list?', opts: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'], ans: 2, exp: 'Unlike arrays, linked lists have no index formula. You must traverse from head node by node — O(n) in worst case.' },
        ],
        codes: {
          cpp: `#include <iostream>
using namespace std;

struct Node {
    int data;
    Node* next;
    Node(int val) : data(val), next(nullptr) {}
};

class SinglyLinkedList {
    Node* head = nullptr;
public:
    void insertFront(int val) {
        Node* n = new Node(val);
        n->next = head;
        head = n;
    }
    void insertBack(int val) {
        Node* n = new Node(val);
        if (!head) { head = n; return; }
        Node* cur = head;
        while (cur->next) cur = cur->next;
        cur->next = n;
    }
    void deleteVal(int val) {
        if (!head) return;
        if (head->data == val) { Node* tmp = head; head = head->next; delete tmp; return; }
        Node* cur = head;
        while (cur->next && cur->next->data != val) cur = cur->next;
        if (cur->next) { Node* tmp = cur->next; cur->next = tmp->next; delete tmp; }
    }
    int search(int val) {
        Node* cur = head; int idx = 0;
        while (cur) { if (cur->data == val) return idx; cur = cur->next; idx++; }
        return -1;
    }
    void print() {
        Node* cur = head;
        while (cur) { cout << cur->data << " -> "; cur = cur->next; }
        cout << "NULL" << endl;
    }
};

int main() {
    SinglyLinkedList ll;
    ll.insertBack(10); ll.insertBack(20); ll.insertBack(30);
    ll.insertFront(5);
    ll.print();
    cout << "Search 20: index " << ll.search(20) << endl;
    ll.deleteVal(20);
    ll.print();
    return 0;
}`,
          java: `class Node { int data; Node next; Node(int v){data=v;} }
class SLL {
    Node head;
    void insertFront(int v){Node n=new Node(v);n.next=head;head=n;}
    void insertBack(int v){Node n=new Node(v);if(head==null){head=n;return;}Node c=head;while(c.next!=null)c=c.next;c.next=n;}
    void delete(int v){if(head==null)return;if(head.data==v){head=head.next;return;}Node c=head;while(c.next!=null&&c.next.data!=v)c=c.next;if(c.next!=null)c.next=c.next.next;}
    void print(){Node c=head;while(c!=null){System.out.print(c.data+" -> ");c=c.next;}System.out.println("NULL");}
    public static void main(String[] a){
        SLL ll=new SLL();
        ll.insertBack(10);ll.insertBack(20);ll.insertBack(30);ll.insertFront(5);
        ll.print();ll.delete(20);ll.print();
    }
}`,
          python: `class Node:
    def __init__(self, data):
        self.data = data
        self.next = None

class SinglyLinkedList:
    def __init__(self): self.head = None
    
    def insert_front(self, val):
        node = Node(val)
        node.next = self.head
        self.head = node
    
    def insert_back(self, val):
        node = Node(val)
        if not self.head: self.head = node; return
        cur = self.head
        while cur.next: cur = cur.next
        cur.next = node
    
    def delete(self, val):
        if not self.head: return
        if self.head.data == val: self.head = self.head.next; return
        cur = self.head
        while cur.next and cur.next.data != val: cur = cur.next
        if cur.next: cur.next = cur.next.next
    
    def search(self, val):
        cur, idx = self.head, 0
        while cur:
            if cur.data == val: return idx
            cur = cur.next; idx += 1
        return -1
    
    def print_list(self):
        vals = []
        cur = self.head
        while cur: vals.append(str(cur.data)); cur = cur.next
        print(" -> ".join(vals) + " -> NULL")

ll = SinglyLinkedList()
ll.insert_back(10); ll.insert_back(20); ll.insert_back(30); ll.insert_front(5)
ll.print_list()
print(f"Search 20: index {ll.search(20)}")
ll.delete(20); ll.print_list()`
        },
      },
      { id: 'reversal', title: 'Reversal', icon: '🔄',
        explanation: `**Reversing a Linked List** is one of the most fundamental and frequently asked problems.\n\n**Iterative Approach — O(n) time, O(1) space:**\nMaintain three pointers: prev, curr, next\n\`\`\`\nprev = NULL\ncurr = head\nwhile curr != NULL:\n    next = curr.next   // save next\n    curr.next = prev   // reverse link\n    prev = curr        // advance prev\n    curr = next        // advance curr\nhead = prev\n\`\`\`\n\n**Step by step for [1→2→3→4→NULL]:**\n\`\`\`\nStep 1: NULL←1  2→3→4\nStep 2: NULL←1←2  3→4\nStep 3: NULL←1←2←3  4\nStep 4: NULL←1←2←3←4\nResult: 4→3→2→1→NULL\n\`\`\`\n\n**Recursive Approach — O(n) time, O(n) space (call stack):**\nBase case: single node. Recursively reverse rest, fix pointer.`,
        complexity: [
          { op: 'Iterative reversal', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Recursive reversal', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
          { op: 'Reverse sublist [l,r]', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(1)' },
        ],
        realWorld: ['Palindrome check on linked list', 'Reversing a sentence word by word', 'Undo stack reversal'],
        keyPoints: ['Three pointers: prev, curr, next', 'Iterative: O(1) space — preferred', 'Recursive: O(n) stack space', 'Must update head to last node'],
        quiz: [
          { q: 'How many pointers are needed to reverse a linked list iteratively?', opts: ['1', '2', '3', '4'], ans: 2, exp: 'Three pointers: prev (tracks previous node), curr (current node), next (saves next before we overwrite curr.next). All three are essential.' },
        ],
        codes: {
          cpp: `#include <iostream>
using namespace std;
struct Node { int data; Node* next; Node(int v):data(v),next(nullptr){} };

Node* reverseIterative(Node* head) {
    Node* prev = nullptr, *curr = head, *next = nullptr;
    while (curr) {
        next = curr->next;    // save next
        curr->next = prev;    // reverse link
        prev = curr;          // advance prev
        curr = next;          // advance curr
    }
    return prev;  // new head
}

Node* reverseRecursive(Node* head) {
    if (!head || !head->next) return head;
    Node* newHead = reverseRecursive(head->next);
    head->next->next = head;
    head->next = nullptr;
    return newHead;
}

void print(Node* head) {
    while (head) { cout << head->data << " -> "; head = head->next; }
    cout << "NULL" << endl;
}
Node* build(vector<int> v) {
    Node* h=nullptr; for(int i=v.size()-1;i>=0;i--){Node* n=new Node(v[i]);n->next=h;h=n;} return h;
}

int main() {
    Node* head = build({1,2,3,4,5});
    cout << "Original: "; print(head);
    head = reverseIterative(head);
    cout << "Reversed: "; print(head);
    head = reverseRecursive(head);
    cout << "Restored: "; print(head);
    return 0;
}`,
          java: `class ReversalLL {
    static class Node { int data; Node next; Node(int v){data=v;} }
    static Node reverse(Node head) {
        Node prev=null, curr=head, next=null;
        while(curr!=null){next=curr.next;curr.next=prev;prev=curr;curr=next;}
        return prev;
    }
    static Node reverseRec(Node head) {
        if(head==null||head.next==null) return head;
        Node nh=reverseRec(head.next);
        head.next.next=head; head.next=null;
        return nh;
    }
    static void print(Node h){while(h!=null){System.out.print(h.data+" -> ");h=h.next;}System.out.println("NULL");}
    public static void main(String[] a){
        Node h=new Node(1);h.next=new Node(2);h.next.next=new Node(3);h.next.next.next=new Node(4);
        System.out.print("Original: ");print(h);
        h=reverse(h);System.out.print("Reversed: ");print(h);
    }
}`,
          python: `class Node:
    def __init__(self, data): self.data=data; self.next=None

def reverse_iterative(head):
    prev, curr = None, head
    while curr:
        nxt = curr.next
        curr.next = prev
        prev = curr
        curr = nxt
    return prev

def reverse_recursive(head):
    if not head or not head.next:
        return head
    new_head = reverse_recursive(head.next)
    head.next.next = head
    head.next = None
    return new_head

def build(vals):
    head = None
    for v in reversed(vals):
        n = Node(v); n.next = head; head = n
    return head

def print_list(head):
    vals = []
    while head: vals.append(str(head.data)); head = head.next
    print(" -> ".join(vals) + " -> NULL")

head = build([1,2,3,4,5])
print("Original:", end=" "); print_list(head)
head = reverse_iterative(head)
print("Reversed:", end=" "); print_list(head)
head = reverse_recursive(head)
print("Restored:", end=" "); print_list(head)`
        },
      },
    ],
  },

  // ── Stack ────────────────────────────────────────────────────
  {
    level: 'beginner', id: 'stack', title: 'Stack', icon: '📚', color: '#2563eb', light: '#eff6ff', border: '#bfdbfe',
    description: 'LIFO structure — the foundation of function calls, undo/redo, and expression evaluation.',
    subtopics: [
      { id: 'implementation', title: 'Implementation', icon: '🏗️',
        explanation: `A **Stack** follows **LIFO** (Last In, First Out). Operations:\n- **Push:** Add element to top — O(1)\n- **Pop:** Remove from top — O(1)\n- **Peek/Top:** View top without removing — O(1)\n- **isEmpty:** Check if empty — O(1)\n\n**Two Implementations:**\n\n**1. Array-based Stack:**\n\`\`\`\nclass Stack:\n    arr = []\n    top = -1\n    push(x): arr[++top] = x\n    pop(): return arr[top--]\n    peek(): return arr[top]\n\`\`\`\n\n**2. Linked List-based Stack:**\n\`\`\`\npush(x): new node, point to old head, update head\npop(): remove head, return its value\n\`\`\`\n\n**Array:** Cache-friendly, fixed size (or dynamic)\n**Linked List:** Dynamic, extra pointer memory`,
        complexity: [
          { op: 'Push', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Pop', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Peek', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Space (n elements)', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
        ],
        realWorld: ['Function call stack', 'Browser back button', 'Undo in editors', 'Expression evaluation', 'DFS traversal'],
        keyPoints: ['LIFO — Last In First Out', 'All operations O(1)', 'Stack Overflow: push on full stack', 'Stack Underflow: pop from empty stack'],
        quiz: [
          { q: 'What is the order of elements popped from stack after pushing 1,2,3,4?', opts: ['1,2,3,4', '4,3,2,1', '2,4,1,3', 'Random'], ans: 1, exp: '4 was pushed last, so it is popped first. Then 3, 2, 1 — LIFO order: 4,3,2,1.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <stack>
#include <stdexcept>
using namespace std;

// Custom array-based stack
class Stack {
    vector<int> arr;
public:
    void push(int x) { arr.push_back(x); }
    int pop() {
        if (isEmpty()) throw underflow_error("Stack underflow!");
        int top = arr.back(); arr.pop_back(); return top;
    }
    int peek() {
        if (isEmpty()) throw underflow_error("Stack empty!");
        return arr.back();
    }
    bool isEmpty() { return arr.empty(); }
    int size() { return arr.size(); }
    void print() {
        cout << "Stack (top→bottom): ";
        for (int i=arr.size()-1;i>=0;i--) cout<<arr[i]<<" ";
        cout<<endl;
    }
};

int main() {
    Stack s;
    s.push(10); s.push(20); s.push(30); s.push(40);
    s.print();
    cout << "Top: " << s.peek() << endl;
    cout << "Pop: " << s.pop() << endl;
    cout << "Pop: " << s.pop() << endl;
    s.print();
    
    // STL stack
    stack<int> stl;
    stl.push(1); stl.push(2); stl.push(3);
    cout << "STL top: " << stl.top() << endl;
    stl.pop();
    cout << "After pop, top: " << stl.top() << endl;
    return 0;
}`,
          java: `import java.util.Stack;
import java.util.ArrayDeque;
public class StackImpl {
    public static void main(String[] args) {
        // Java Stack (legacy)
        Stack<Integer> s = new Stack<>();
        s.push(10); s.push(20); s.push(30); s.push(40);
        System.out.println("Stack: " + s);
        System.out.println("Top: " + s.peek());
        System.out.println("Pop: " + s.pop());
        System.out.println("After pop: " + s);
        
        // Preferred: ArrayDeque as stack
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        dq.push(1); dq.push(2); dq.push(3);
        System.out.println("Deque top: " + dq.peek());
        System.out.println("Deque pop: " + dq.pop());
        System.out.println("Is empty: " + dq.isEmpty());
    }
}`,
          python: `# Python list as stack
stack = []

# Push
stack.append(10)
stack.append(20)
stack.append(30)
stack.append(40)
print(f"Stack: {stack}")
print(f"Top (peek): {stack[-1]}")

# Pop
print(f"Pop: {stack.pop()}")
print(f"After pop: {stack}")

# Stack using collections.deque (thread-safe, faster)
from collections import deque
dq = deque()
dq.append(1); dq.append(2); dq.append(3)
print(f"\\nDeque: {list(dq)}")
print(f"Pop from deque: {dq.pop()}")

# Custom stack class
class Stack:
    def __init__(self): self._data = []
    def push(self, x): self._data.append(x)
    def pop(self):
        if self.is_empty(): raise IndexError("Stack underflow!")
        return self._data.pop()
    def peek(self): return self._data[-1] if not self.is_empty() else None
    def is_empty(self): return len(self._data) == 0
    def size(self): return len(self._data)
    def __str__(self): return str(self._data[::-1])

s = Stack()
s.push(5); s.push(10); s.push(15)
print(f"\\nCustom stack: {s}")
print(f"Pop: {s.pop()}")
print(f"Size: {s.size()}")`
        },
      },
      { id: 'balanced-parentheses', title: 'Balanced Parentheses', icon: '🔢',
        explanation: `**Balanced Parentheses** is a classic stack application. Given a string of brackets, determine if they are properly nested and closed.\n\n**Valid:** \`{[()]}\`, \`(())\`, \`[]\`\n**Invalid:** \`{[\`  (unclosed), \`([)]\` (wrong order), \`)\` (no opening)\n\n**Algorithm using Stack:**\n\`\`\`\nfor each character c:\n    if c is opening bracket ( { [ :\n        push to stack\n    else if c is closing bracket ) } ] :\n        if stack is empty: return False  // no matching open\n        top = stack.pop()\n        if top doesn't match c: return False  // wrong pair\nreturn stack.isEmpty()  // unmatched opens?\n\`\`\`\n\n**Matching pairs:** '(' ↔ ')' &nbsp;&nbsp; '[' ↔ ']' &nbsp;&nbsp; '{' ↔ '}'\n\n**Key insight:** When we see a closing bracket, the most recent unmatched opening bracket MUST be its match — that's exactly what a stack gives us.`,
        complexity: [
          { op: 'Check balanced string', best: 'O(1)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
        ],
        realWorld: ['Compiler syntax checking', 'XML/HTML tag validation', 'IDE bracket matching', 'Math expression validation'],
        keyPoints: ['Push opening brackets', 'On closing: pop and verify match', 'Empty stack at end = balanced', 'Stack not empty = unclosed brackets'],
        quiz: [
          { q: 'For string "([)]", is it balanced?', opts: ['Yes', 'No'], ans: 1, exp: '"([)]" — after pushing (, [, we see ) which must match [ (top of stack), but it doesn\'t match (. Invalid! Correct balanced version: "([])".'},
        ],
        codes: {
          cpp: `#include <iostream>
#include <stack>
#include <string>
using namespace std;

bool isBalanced(const string& s) {
    stack<char> st;
    for (char c : s) {
        if (c=='(' || c=='[' || c=='{') {
            st.push(c);
        } else if (c==')' || c==']' || c=='}') {
            if (st.empty()) return false;
            char top = st.top(); st.pop();
            if ((c==')' && top!='(') ||
                (c==']' && top!='[') ||
                (c=='}' && top!='{')) return false;
        }
    }
    return st.empty();
}

int main() {
    vector<string> tests = {"{[()]}", "([)]", "{[]}", "(()", "{", "[]{}()"};
    for (auto& t : tests)
        cout << t << " -> " << (isBalanced(t) ? "VALID" : "INVALID") << endl;
    return 0;
}`,
          java: `import java.util.Stack;
public class BalancedParens {
    static boolean isBalanced(String s) {
        Stack<Character> st = new Stack<>();
        for (char c : s.toCharArray()) {
            if (c=='(' || c=='[' || c=='{') st.push(c);
            else if (c==')' || c==']' || c=='}') {
                if (st.isEmpty()) return false;
                char top = st.pop();
                if ((c==')' && top!='(') || (c==']' && top!='[') || (c=='}' && top!='{')) return false;
            }
        }
        return st.isEmpty();
    }
    public static void main(String[] a) {
        String[] tests = {"{[()]}", "([)]", "{[]}", "(()", "[]{}()"};
        for (String t : tests)
            System.out.println(t + " -> " + (isBalanced(t)?"VALID":"INVALID"));
    }
}`,
          python: `def is_balanced(s):
    stack = []
    pairs = {')':'(', ']':'[', '}':'{'}
    for c in s:
        if c in '([{':
            stack.append(c)
        elif c in ')]}':
            if not stack or stack[-1] != pairs[c]:
                return False
            stack.pop()
    return len(stack) == 0

tests = ["{[()]}", "([)]", "{[]}", "(()", "{", "[]{}()"]
for t in tests:
    print(f"{t} -> {'VALID' if is_balanced(t) else 'INVALID'}")`
        },
      },
    ],
  },

  // ── Queue ─────────────────────────────────────────────────────
  {
    level: 'beginner', id: 'queue', title: 'Queue', icon: '🚶', color: '#16a34a', light: '#f0fdf4', border: '#bbf7d0',
    description: 'FIFO structure — the backbone of scheduling, BFS, and async systems.',
    subtopics: [
      { id: 'simple-queue', title: 'Simple Queue', icon: '➡️',
        explanation: `A **Queue** follows **FIFO** (First In, First Out) — like a real queue at a counter. Operations:\n- **Enqueue:** Add to rear — O(1)\n- **Dequeue:** Remove from front — O(1)\n- **Peek/Front:** View front element — O(1)\n- **isEmpty:** Check if empty — O(1)\n\n**Implementation with Array:**\nMaintain front and rear pointers:\n\`\`\`\nenqueue(x): arr[rear] = x; rear++\ndequeue(): x = arr[front]; front++\n\`\`\`\n\n**Problem:** After many enqueue/dequeue operations, front moves forward but we can't reuse the empty spaces at the beginning. Solution: **Circular Queue**!\n\n**Implementation with Linked List:**\n- Head = front (dequeue from here)\n- Tail = rear (enqueue here)\n- Both operations O(1)!`,
        complexity: [
          { op: 'Enqueue', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Dequeue', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
          { op: 'Peek', best: 'O(1)', avg: 'O(1)', worst: 'O(1)', space: 'O(1)' },
        ],
        realWorld: ['Printer job queue', 'CPU task scheduling', 'BFS graph traversal', 'Message queues (Kafka)'],
        keyPoints: ['FIFO — First In First Out', 'Enqueue at rear, Dequeue from front', 'All operations O(1)', 'Array implementation wastes space — use circular or linked list'],
        quiz: [
          { q: 'After enqueue(1), enqueue(2), enqueue(3), dequeue() — what is the front?', opts: ['3', '1', '2', 'Empty'], ans: 2, exp: '1 was enqueued first, so it is dequeued first (FIFO). After dequeue(), front becomes 2.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <queue>
#include <deque>
using namespace std;
int main() {
    queue<int> q;
    q.push(10); q.push(20); q.push(30); q.push(40);
    cout << "Front: " << q.front() << ", Back: " << q.back() << endl;
    cout << "Size: " << q.size() << endl;
    cout << "Dequeue order: ";
    while (!q.empty()) { cout << q.front() << " "; q.pop(); }
    cout << endl;
    
    // Deque — double-ended queue
    deque<int> dq;
    dq.push_back(1); dq.push_back(2); dq.push_back(3);
    dq.push_front(0);
    cout << "Deque: ";
    for (int x : dq) cout << x << " ";
    cout << endl;
    return 0;
}`,
          java: `import java.util.*;
public class QueueImpl {
    public static void main(String[] a) {
        Queue<Integer> q = new LinkedList<>();
        q.offer(10); q.offer(20); q.offer(30); q.offer(40);
        System.out.println("Front: " + q.peek() + ", Size: " + q.size());
        System.out.print("Dequeue: ");
        while (!q.isEmpty()) System.out.print(q.poll()+" ");
        System.out.println();
        
        // ArrayDeque as queue
        ArrayDeque<Integer> dq = new ArrayDeque<>();
        dq.offerLast(1); dq.offerLast(2); dq.offerLast(3);
        dq.offerFirst(0);
        System.out.println("Deque: " + dq);
    }
}`,
          python: `from collections import deque

# Queue using deque
q = deque()
q.append(10); q.append(20); q.append(30); q.append(40)
print(f"Front: {q[0]}, Rear: {q[-1]}, Size: {len(q)}")
print("Dequeue order:", end=" ")
while q:
    print(q.popleft(), end=" ")
print()

# queue module (thread-safe)
import queue
q2 = queue.Queue()
q2.put(1); q2.put(2); q2.put(3)
print(f"Queue size: {q2.qsize()}")
print(f"Get: {q2.get()}")`
        },
      },
    ],
  },

  // ── INTERMEDIATE ─────────────────────────────────────────────
  {
    level: 'intermediate', id: 'trees', title: 'Trees', icon: '🌳', color: '#2563eb', light: '#eff6ff', border: '#bfdbfe',
    description: 'Hierarchical structures — the foundation of databases, filesystems, and compilers.',
    subtopics: [
      { id: 'binary-tree', title: 'Binary Tree', icon: '🌲',
        explanation: `A **Binary Tree** is a hierarchical structure where each node has at most **2 children**: left and right.\n\n**Terminology:**\n- **Root:** Topmost node (no parent)\n- **Leaf:** Node with no children\n- **Height:** Longest path from root to any leaf\n- **Depth:** Distance from root to a node\n- **Level:** Depth + 1\n\n**Types of Binary Trees:**\n1. **Full:** Every node has 0 or 2 children\n2. **Complete:** All levels filled except possibly last (filled left to right)\n3. **Perfect:** All internal nodes have 2 children, all leaves at same level\n4. **Balanced:** Height is O(log n) — AVL, Red-Black\n5. **Degenerate/Skewed:** Every node has only one child (like linked list)\n\n**Tree Traversals:**\n- **Inorder (LNR):** Left → Node → Right\n- **Preorder (NLR):** Node → Left → Right\n- **Postorder (LRN):** Left → Right → Node\n- **Level Order (BFS):** Level by level using queue`,
        complexity: [
          { op: 'Access (BST)', best: 'O(log n)', avg: 'O(log n)', worst: 'O(n)', space: 'O(1)' },
          { op: 'Traversal', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(h)' },
          { op: 'Height', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(h)' },
          { op: 'Space (n nodes)', best: 'O(n)', avg: 'O(n)', worst: 'O(n)', space: 'O(n)' },
        ],
        realWorld: ['File system directories', 'HTML DOM', 'Database B-trees', 'Decision trees in ML', 'XML/JSON parsing'],
        keyPoints: ['At most 2 children per node', 'Height = log n for balanced, n for skewed', 'Inorder of BST = sorted array', 'Level order uses BFS with queue'],
        quiz: [
          { q: 'What traversal gives sorted output for a BST?', opts: ['Preorder', 'Postorder', 'Inorder', 'Level order'], ans: 2, exp: 'Inorder traversal (Left→Root→Right) visits nodes in ascending order for any BST. This is a fundamental BST property.' },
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
        },
      },
    ],
  },

  // ── ADVANCED ─────────────────────────────────────────────────
  {
    level: 'advanced', id: 'graph-algorithms', title: 'Graph Algorithms', icon: '🗺️', color: '#7c3aed', light: '#f5f3ff', border: '#ddd6fe',
    description: "Shortest paths, MSTs, and flow algorithms — the backbone of maps, networks, and optimization.",
    subtopics: [
      { id: 'dijkstra', title: "Dijkstra's Algorithm", icon: '📍',
        explanation: `**Dijkstra's Algorithm** finds the shortest path from a source vertex to all other vertices in a **weighted graph with non-negative weights**.\n\n**Algorithm:**\n1. Initialize dist[source]=0, dist[all others]=∞\n2. Use a **min-heap** (priority queue) containing (dist, vertex)\n3. While heap is not empty:\n   - Extract vertex u with minimum distance\n   - For each neighbor v of u:\n     - If dist[u] + weight(u,v) < dist[v]:\n       - Update dist[v] = dist[u] + weight(u,v)\n       - Add (dist[v], v) to heap\n\n**Why non-negative weights?** If we relax edge (u,v) with negative weight, we might need to update distances we already finalized. Bellman-Ford handles negatives.\n\n**Key Insight:** Once a vertex is extracted from the min-heap, its shortest distance is finalized — greedy choice is optimal because all edge weights are non-negative.`,
        complexity: [
          { op: 'Dijkstra (min-heap)', best: 'O(V)', avg: 'O((V+E) log V)', worst: 'O((V+E) log V)', space: 'O(V+E)' },
          { op: 'Dijkstra (simple)', best: 'O(V²)', avg: 'O(V²)', worst: 'O(V²)', space: 'O(V)' },
        ],
        realWorld: ['Google Maps shortest path', 'Network routing (OSPF)', 'GPS navigation', 'Flight connections optimization'],
        keyPoints: ['Only works with non-negative weights', 'Greedy: extract min, relax neighbors', 'Min-heap gives O((V+E) log V)', 'Use Bellman-Ford for negative weights'],
        quiz: [
          { q: 'Why does Dijkstra fail with negative edge weights?', opts: ['It is too slow', 'Greedy finalization is wrong — a later negative edge could give shorter path', 'It requires sorted edges', 'Negative weights don\'t exist'], ans: 1, exp: 'Dijkstra assumes: once a vertex is extracted with minimum distance, it is finalized. A negative edge discovered later could provide a shorter path — violating this assumption.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <queue>
#include <climits>
using namespace std;
typedef pair<int,int> pii;

vector<int> dijkstra(int src, int V, vector<vector<pii>>& adj) {
    vector<int> dist(V, INT_MAX);
    priority_queue<pii, vector<pii>, greater<pii>> pq;
    dist[src] = 0;
    pq.push({0, src});
    
    while (!pq.empty()) {
        auto [d, u] = pq.top(); pq.pop();
        if (d > dist[u]) continue;  // stale entry
        for (auto [w, v] : adj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.push({dist[v], v});
            }
        }
    }
    return dist;
}

int main() {
    int V = 5;
    vector<vector<pii>> adj(V);
    // Add edges: adj[u].push_back({weight, v})
    adj[0].push_back({4,1}); adj[0].push_back({2,2});
    adj[1].push_back({5,3}); adj[2].push_back({1,1});
    adj[2].push_back({8,3}); adj[3].push_back({2,4});
    
    auto dist = dijkstra(0, V, adj);
    cout << "Shortest distances from vertex 0:" << endl;
    for (int i = 0; i < V; i++)
        cout << "  0 -> " << i << " = " << dist[i] << endl;
    return 0;
}`,
          java: `import java.util.*;
public class Dijkstra {
    static int[] dijkstra(int src, int V, List<List<int[]>> adj) {
        int[] dist = new int[V];
        Arrays.fill(dist, Integer.MAX_VALUE);
        dist[src] = 0;
        PriorityQueue<int[]> pq = new PriorityQueue<>(Comparator.comparingInt(a->a[0]));
        pq.offer(new int[]{0, src});
        while (!pq.isEmpty()) {
            int[] curr = pq.poll();
            int d=curr[0], u=curr[1];
            if (d > dist[u]) continue;
            for (int[] e : adj.get(u)) {
                int w=e[0], v=e[1];
                if (dist[u]+w < dist[v]) { dist[v]=dist[u]+w; pq.offer(new int[]{dist[v],v}); }
            }
        }
        return dist;
    }
    public static void main(String[] a) {
        int V=5; List<List<int[]>> adj=new ArrayList<>();
        for(int i=0;i<V;i++) adj.add(new ArrayList<>());
        adj.get(0).add(new int[]{4,1}); adj.get(0).add(new int[]{2,2});
        adj.get(1).add(new int[]{5,3}); adj.get(2).add(new int[]{1,1});
        adj.get(2).add(new int[]{8,3}); adj.get(3).add(new int[]{2,4});
        int[] dist=dijkstra(0,V,adj);
        for(int i=0;i<V;i++) System.out.println("0->"+i+"="+dist[i]);
    }
}`,
          python: `import heapq

def dijkstra(src, V, adj):
    dist = [float('inf')] * V
    dist[src] = 0
    heap = [(0, src)]  # (distance, vertex)
    
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:  # stale entry
            continue
        for w, v in adj[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w
                heapq.heappush(heap, (dist[v], v))
    return dist

V = 5
adj = [[] for _ in range(V)]
adj[0] += [(4,1),(2,2)]; adj[1] += [(5,3)]
adj[2] += [(1,1),(8,3)]; adj[3] += [(2,4)]

dist = dijkstra(0, V, adj)
print("Shortest distances from vertex 0:")
for i, d in enumerate(dist):
    print(f"  0 -> {i} = {d}")`
        },
      },
    ],
  },

  // ── COMPETITIVE ───────────────────────────────────────────────
  {
    level: 'competitive', id: 'network-flow', title: 'Network Flow', icon: '🌊', color: '#dc2626', light: '#fef2f2', border: '#fecaca',
    description: 'Maximum flow, minimum cut — algorithms powering logistics, matching, and network optimization.',
    subtopics: [
      { id: 'ford-fulkerson', title: 'Ford-Fulkerson', icon: '🔀',
        explanation: `**Ford-Fulkerson** finds the **maximum flow** from source (s) to sink (t) in a flow network.\n\n**Key Concepts:**\n- **Capacity c(u,v):** Max flow allowed on edge (u,v)\n- **Flow f(u,v):** Actual flow on edge\n- **Residual Graph:** For each edge (u,v) with capacity c and flow f:\n  - Forward edge: c-f remaining capacity\n  - Backward edge: f units (can "undo" flow)\n- **Augmenting Path:** Path from s to t in residual graph with positive capacity\n\n**Algorithm:**\n\`\`\`\nwhile there exists augmenting path P from s to t:\n    bottleneck = min capacity along P\n    update flows along P (forward and backward edges)\n    max_flow += bottleneck\nreturn max_flow\n\`\`\`\n\n**Max-Flow Min-Cut Theorem:** The maximum flow equals the minimum cut capacity — a fundamental duality theorem.\n\n**Edmond-Karp (BFS augmentation) = O(VE²)** is the standard implementation.`,
        complexity: [
          { op: 'Ford-Fulkerson (DFS)', best: 'O(E × max_flow)', avg: 'O(E × max_flow)', worst: 'O(E × max_flow)', space: 'O(V+E)' },
          { op: 'Edmonds-Karp (BFS)', best: 'O(VE²)', avg: 'O(VE²)', worst: 'O(VE²)', space: 'O(V+E)' },
          { op: "Dinic's", best: 'O(V²E)', avg: 'O(V²E)', worst: 'O(V²E)', space: 'O(V+E)' },
        ],
        realWorld: ['Network bandwidth optimization', 'Supply chain logistics', 'Bipartite matching', 'Image segmentation', 'Airline scheduling'],
        keyPoints: ['Residual graph enables flow cancellation', 'BFS augmentation (Edmonds-Karp) is polynomial', 'Max-Flow = Min-Cut (duality theorem)', "Dinic's is fastest in practice"],
        quiz: [
          { q: 'What is the Max-Flow Min-Cut theorem?', opts: ['Max flow = number of edges', 'Maximum flow = minimum cut capacity', 'Min cut = min edges to remove', 'Flow = capacity always'], ans: 1, exp: 'The maximum flow from s to t equals the capacity of the minimum cut — the smallest set of edges whose removal disconnects s from t. A fundamental result in combinatorics.' },
        ],
        codes: {
          cpp: `#include <iostream>
#include <vector>
#include <queue>
#include <climits>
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
        },
      },
    ],
  },
];

export { REMAINING };

// Merge with base curriculum
export const ALL_CURRICULUM = [...CURRICULUM_BASE, ...REMAINING];

// Get full topic by id from all levels
export function getTopicFromAll(topicId) {
  return ALL_CURRICULUM.find(t => t.id === topicId);
}

export function getSubtopicFromAll(topicId, subtopicId) {
  const topic = getTopicFromAll(topicId);
  if (!topic) return null;
  return { topic, subtopic: topic.subtopics.find(s => s.id === subtopicId) };
}
