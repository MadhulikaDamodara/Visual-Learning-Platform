import sys
d = sys.stdin.read().split(); n = int(d[0]); a = [int(x) for x in d[1:1 + n]]
for j in range(n - 1):
    if a[j] > a[j + 1]:
        a[j], a[j + 1] = a[j + 1], a[j]
print(*a)
