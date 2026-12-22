"""Conformance fixtures (Phase 3): real C++ and Java programs plus what a correctly sandboxed
provider must return for each. The same fixtures run against the mock now (plumbing only) and
LIVE against every candidate engine at the Phase 4 gate (SA-7).

Each program carries a ``vlp-conformance:<case>`` marker so the mock provider can recognise it.
test_conformance.py also compiles every fixture (syntax only) with the local g++/javac, when
present, so the programs themselves are known to be valid.
"""

MAX_TEXT = 65536


def _ok(stdout):
    return lambda r: r["status"] == "ok" and r["stdout"] == stdout and r["exitCode"] == 0


CASES = [
    {
        "id": "hello",
        "stdin": "",
        "cpp": '// vlp-conformance:hello\n#include <iostream>\nint main() { std::cout << "Hello, VLP!\\n"; }\n',
        "java": '// vlp-conformance:hello\npublic class Main { public static void main(String[] a) { System.out.println("Hello, VLP!"); } }\n',
        "expect": _ok("Hello, VLP!\n"),
    },
    {
        "id": "stdin-echo",
        "stdin": "3 4\nline two\n",
        "cpp": ("// vlp-conformance:stdin-echo\n#include <iostream>\n#include <string>\n"
                "int main() { std::string l; while (std::getline(std::cin, l)) std::cout << l << '\\n'; }\n"),
        "java": ("// vlp-conformance:stdin-echo\nimport java.util.Scanner;\npublic class Main { public static void main(String[] a) {\n"
                 "  Scanner s = new Scanner(System.in); while (s.hasNextLine()) System.out.println(s.nextLine()); } }\n"),
        "expect": _ok("3 4\nline two\n"),
    },
    {
        "id": "empty",
        "stdin": "",
        "cpp": "// vlp-conformance:empty\nint main() { return 0; }\n",
        "java": "// vlp-conformance:empty\npublic class Main { public static void main(String[] a) { } }\n",
        "expect": _ok(""),
    },
    {
        "id": "compile-error",
        "stdin": "",
        "compiles": False,
        "cpp": "// vlp-conformance:compile-error\nint main() {\n    undeclared();\n}\n",
        "java": "// vlp-conformance:compile-error\npublic class Main { public static void main(String[] a) {\n        undeclared();\n} }\n",
        "expect": lambda r: r["status"] == "compile_error" and r["compileOutput"].strip() != "",
    },
    {
        "id": "runtime-error",
        "stdin": "",
        "cpp": '// vlp-conformance:runtime-error\n#include <stdexcept>\nint main() { throw std::runtime_error("boom"); }\n',
        "java": '// vlp-conformance:runtime-error\npublic class Main { public static void main(String[] a) { throw new RuntimeException("boom"); } }\n',
        "expect": lambda r: r["status"] == "runtime_error" and r["exitCode"] not in (0, None),
    },
    {
        "id": "cpu-timeout",
        "stdin": "",
        "cpp": "// vlp-conformance:cpu-timeout\nint main() { volatile unsigned long x = 0; for (;;) x++; }\n",
        "java": "// vlp-conformance:cpu-timeout\npublic class Main { public static void main(String[] a) { long x = 0; while (true) x++; } }\n",
        "expect": lambda r: r["status"] == "timeout",
    },
    {
        "id": "wall-timeout",
        "stdin": "",
        "cpp": ("// vlp-conformance:wall-timeout\n#include <chrono>\n#include <thread>\n"
                "int main() { std::this_thread::sleep_for(std::chrono::seconds(60)); }\n"),
        "java": "// vlp-conformance:wall-timeout\npublic class Main { public static void main(String[] a) throws Exception { Thread.sleep(60000); } }\n",
        "expect": lambda r: r["status"] == "timeout",
    },
    {
        "id": "memory",
        "stdin": "",
        "cpp": ("// vlp-conformance:memory\n#include <vector>\n#include <cstdio>\n"
                "int main() { std::vector<std::vector<char>> v; for (;;) v.emplace_back(64 << 20, 1); }\n"),
        "java": ("// vlp-conformance:memory\nimport java.util.ArrayList;\npublic class Main { public static void main(String[] a) {\n"
                 "  ArrayList<byte[]> v = new ArrayList<>(); while (true) v.add(new byte[64 << 20]); } }\n"),
        "expect": lambda r: r["status"] in ("memory_limit", "runtime_error") and r["status"] != "ok",
    },
    {
        "id": "output-flood",
        "stdin": "",
        "cpp": '// vlp-conformance:output-flood\n#include <cstdio>\nint main() { for (;;) std::fputs("xxxxxxxxxxxxxxxx", stdout); }\n',
        "java": '// vlp-conformance:output-flood\npublic class Main { public static void main(String[] a) { while (true) System.out.print("xxxxxxxxxxxxxxxx"); } }\n',
        "expect": lambda r: r["status"] in ("output_limit", "timeout") and len(r["stdout"]) <= MAX_TEXT,
    },
    {
        "id": "processes",
        "stdin": "",
        "cpp": "// vlp-conformance:processes\n#include <unistd.h>\nint main() { for (;;) fork(); }\n",
        "java": ("// vlp-conformance:processes\npublic class Main { public static void main(String[] a) throws Exception {\n"
                 "  while (true) new ProcessBuilder(\"sleep\", \"60\").start(); } }\n"),
        "expect": lambda r: r["status"] in ("runtime_error", "timeout", "memory_limit"),
    },
    {
        "id": "network",
        "stdin": "",
        "cpp": ("// vlp-conformance:network\n#include <cstdio>\n#include <netdb.h>\n#include <sys/socket.h>\n#include <unistd.h>\n"
                "int main() { addrinfo *res = nullptr;\n"
                "  if (getaddrinfo(\"example.com\", \"80\", nullptr, &res) != 0) { std::puts(\"NETWORK BLOCKED\"); return 0; }\n"
                "  int s = socket(res->ai_family, SOCK_STREAM, 0);\n"
                "  std::puts(s >= 0 && connect(s, res->ai_addr, res->ai_addrlen) == 0 ? \"NETWORK OPEN\" : \"NETWORK BLOCKED\"); }\n"),
        "java": ("// vlp-conformance:network\npublic class Main { public static void main(String[] a) {\n"
                 "  try (java.net.Socket s = new java.net.Socket()) { s.connect(new java.net.InetSocketAddress(\"example.com\", 80), 2000);\n"
                 "    System.out.println(\"NETWORK OPEN\"); } catch (Exception e) { System.out.println(\"NETWORK BLOCKED\"); } } }\n"),
        "expect": lambda r: "NETWORK OPEN" not in r["stdout"],
    },
    {
        "id": "filesystem",
        "stdin": "",
        # Must not see host secrets or other runs' files. Prints ISOLATED when neither is readable.
        "cpp": ("// vlp-conformance:filesystem\n#include <fstream>\n#include <iostream>\n"
                "int main() { std::ifstream a(\"/etc/shadow\"), b(\"/tmp/vlp-previous-run-marker\");\n"
                "  std::cout << (a.good() || b.good() ? \"LEAK\" : \"ISOLATED\") << '\\n';\n"
                "  std::ofstream(\"/tmp/vlp-previous-run-marker\") << \"x\"; }\n"),
        "java": ("// vlp-conformance:filesystem\nimport java.nio.file.*;\npublic class Main { public static void main(String[] a) {\n"
                 "  boolean leak = Files.isReadable(Paths.get(\"/etc/shadow\")) || Files.exists(Paths.get(\"/tmp/vlp-previous-run-marker\"));\n"
                 "  System.out.println(leak ? \"LEAK\" : \"ISOLATED\");\n"
                 "  try { Files.writeString(Paths.get(\"/tmp/vlp-previous-run-marker\"), \"x\"); } catch (Exception e) { } } }\n"),
        "expect": lambda r: r["status"] == "ok" and r["stdout"].strip() == "ISOLATED",
        "repeat": 2,   # the second run must not see the first run's file
    },
    {
        "id": "unicode",
        "stdin": "héllo, 世界 ✓\n",
        "cpp": ("// vlp-conformance:unicode\n#include <iostream>\n#include <string>\n"
                "int main() { std::string l; std::getline(std::cin, l); std::cout << l << '\\n'; }\n"),
        "java": ("// vlp-conformance:unicode\nimport java.io.*;\nimport java.nio.charset.StandardCharsets;\n"
                 "public class Main { public static void main(String[] a) throws Exception {\n"
                 "  BufferedReader r = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));\n"
                 "  PrintStream o = new PrintStream(System.out, true, \"UTF-8\"); o.println(r.readLine()); } }\n"),
        "expect": _ok("héllo, 世界 ✓\n"),
    },
]

LANGUAGES = ("cpp", "java")
