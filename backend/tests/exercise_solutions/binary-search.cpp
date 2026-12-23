#include <iostream>
#include <vector>
int main() { int n; std::cin >> n; std::vector<int> a(n); for (auto& v : a) std::cin >> v; int t; std::cin >> t;
  int lo = 0, hi = n - 1, r = -1; while (lo <= hi) { int mid = lo + (hi - lo) / 2; if (a[mid] == t) { r = mid; break; } if (a[mid] < t) lo = mid + 1; else hi = mid - 1; } std::cout << r << "\n"; }
