import sys
d = sys.stdin.read().split(); n = int(d[0]); a = [int(x) for x in d[1:1 + n]]; t = int(d[1 + n])
print(next((i for i, v in enumerate(a) if v == t), -1))
