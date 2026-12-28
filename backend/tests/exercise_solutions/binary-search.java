import java.util.*;
public class Main { public static void main(String[] x) { Scanner in = new Scanner(System.in); int n = in.nextInt(); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = in.nextInt(); int t = in.nextInt();
  int lo = 0, hi = n - 1, r = -1; while (lo <= hi) { int mid = lo + (hi - lo) / 2; if (a[mid] == t) { r = mid; break; } if (a[mid] < t) lo = mid + 1; else hi = mid - 1; } System.out.println(r); } }
