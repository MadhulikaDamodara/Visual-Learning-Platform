import sys
line = sys.stdin.readline().strip()
pairs, stack, ok = {')': '(', ']': '[', '}': '{'}, [], True
for c in line:
    if c in '([{':
        stack.append(c)
    elif not stack or stack.pop() != pairs[c]:
        ok = False
        break
print("YES" if ok and not stack else "NO")
