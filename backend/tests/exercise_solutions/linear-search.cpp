#include <iostream>
#include <vector>
int main() { int n; std::cin >> n; std::vector<int> a(n); for (auto& v : a) std::cin >> v; int t; std::cin >> t; int r = -1; for (int i = 0; i < n; i++) if (a[i] == t) { r = i; break; } std::cout << r << "\n"; }
