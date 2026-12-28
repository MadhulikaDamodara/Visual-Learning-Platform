import sys
d = sys.stdin.read().split(); n = int(d[0]); a = [int(x) for x in d[1:1 + n]]; t = int(d[1 + n])
lo, hi, r = 0, n - 1, -1
while lo <= hi:
    mid = (lo + hi) // 2
    if a[mid] == t:
        r = mid
        break
    if a[mid] < t:
        lo = mid + 1
    else:
        hi = mid - 1
print(r)
