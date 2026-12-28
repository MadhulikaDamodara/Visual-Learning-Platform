#include <iostream>
#include <utility>
#include <vector>
int main() { int n; std::cin >> n; std::vector<int> a(n); for (auto& v : a) std::cin >> v;
  for (int j = 0; j + 1 < n; j++) if (a[j] > a[j + 1]) std::swap(a[j], a[j + 1]);
  for (int i = 0; i < n; i++) std::cout << a[i] << (i + 1 < n ? " " : "\n"); }
