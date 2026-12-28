import java.util.*;
public class Main { public static void main(String[] x) { Scanner in = new Scanner(System.in); int n = in.nextInt(); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = in.nextInt();
  for (int j = 0; j + 1 < n; j++) if (a[j] > a[j + 1]) { int t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; }
  StringJoiner s = new StringJoiner(" "); for (int v : a) s.add(String.valueOf(v)); System.out.println(s); } }
