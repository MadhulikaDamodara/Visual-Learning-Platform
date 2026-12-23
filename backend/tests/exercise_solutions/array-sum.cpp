#include <iostream>
int main() { int n; std::cin >> n; long long s = 0, v; for (int i = 0; i < n; i++) { std::cin >> v; s += v; } std::cout << s << "\n"; }
