import java.util.*;
public class Main { public static void main(String[] x) { int n = new Scanner(System.in).nextInt(); long a = 0, b = 1; for (int i = 0; i < n; i++) { long t = a + b; a = b; b = t; } System.out.println(a); } }
