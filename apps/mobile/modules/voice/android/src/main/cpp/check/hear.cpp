#include "words.h"
#include <chrono>
#include <cstdio>
int main(int c, char ** v) { // model lang threads wav...
    auto now = [] { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); };
    double t = now(); auto * w = words_open(v[1], atoi(v[3])); printf("open %.2f\n", now() - t); if (!w) return 1; std::atomic<bool> stop{false};
    for (int i = 4; i < c; ++i) { FILE * f = fopen(v[i], "rb"); fseek(f, 44, 0); std::vector<int16_t> s(16000 * 60); s.resize(fread(s.data(), 2, s.size(), f)); fclose(f);
        t = now(); auto o = words_heard(w, s, v[2], stop); printf("%.1fs took %.2f | %s\n", s.size() / 16000., now() - t, o.c_str()); }
    words_close(w);
}
