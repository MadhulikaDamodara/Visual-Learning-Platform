import java.util.*;
public class Main { public static void main(String[] x) { Scanner in = new Scanner(System.in); int n = in.nextInt(); int[] a = new int[n]; for (int i = 0; i < n; i++) a[i] = in.nextInt(); int t = in.nextInt(); int r = -1; for (int i = 0; i < n; i++) if (a[i] == t) { r = i; break; } System.out.println(r); } }
