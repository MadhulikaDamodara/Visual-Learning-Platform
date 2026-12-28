import java.util.*;
public class Main { public static void main(String[] x) { Scanner in = new Scanner(System.in); String s = in.hasNextLine() ? in.nextLine().trim() : ""; Deque<Character> st = new ArrayDeque<>(); boolean ok = true;
  for (char c : s.toCharArray()) { if ("([{".indexOf(c) >= 0) st.push(c); else { char o = c == ')' ? '(' : c == ']' ? '[' : '{'; if (st.isEmpty() || st.pop() != o) { ok = false; break; } } }
  System.out.println(ok && st.isEmpty() ? "YES" : "NO"); } }
