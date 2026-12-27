// try <dir> <threads|gpu> < lines of: out.wav|voice.npy|rate|seed|dir=dose,dir=dose|text
#include "mouth.h"
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>
#include <cstring>
static double now() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
int main(int c, char ** v) {
    std::string d = v[1], err; bool gpu = !strcmp(v[2], "gpu"); double t = now();
    Mouth * m = mouth_open(d + "/backbone-ptq.gguf", d + "/zac-keep2.gguf", d + "/steer.gguf", gpu ? 0 : atoi(v[2]), gpu, err);
    if (!m) { puts(err.c_str()); return 1; }
    printf("open %.2fs\n", now() - t);
    for (std::string line; std::getline(std::cin, line);) {
        std::stringstream ss(line); std::string out, npy, rate, seed, feel, text;
        std::getline(ss, out, '|'); std::getline(ss, npy, '|'); std::getline(ss, rate, '|'); std::getline(ss, seed, '|'); std::getline(ss, feel, '|'); std::getline(ss, text);
        Saying s; s.text = text; s.rate = atof(rate.c_str()); s.seed = atoi(seed.c_str());
        if (!npy.empty()) { std::ifstream f(npy, std::ios::binary); std::string b((std::istreambuf_iterator<char>(f)), {}); s.speaker.resize(192); memcpy(s.speaker.data(), b.data() + b.size() - 768, 768); }
        std::stringstream fs(feel); for (std::string x; std::getline(fs, x, ',');) { auto e = x.find('='); s.feeling[x.substr(0, e)] = atof(x.c_str() + e + 1); }
        std::vector<float> all; double first = 0; t = now(); err.clear();
        bool ok = mouth_say(m, s, [&](const float * p, size_t n) { if (all.empty()) first = now() - t; all.insert(all.end(), p, p + n); return true; }, err);
        double took = now() - t, len = all.size() / 44100.0;
        printf("%s ok=%d first=%.2fs took=%.2fs audio=%.2fs rtf=%.2f %s\n", out.c_str(), ok, first, took, len, took / len, err.c_str()); fflush(stdout);
        FILE * f = fopen(out.c_str(), "wb"); uint32_t n = all.size() * 2, r = 44100, br = 88200, sz = 36 + n, k = 16; uint16_t one = 1, two = 2, b16 = 16;
        fwrite("RIFF", 1, 4, f); fwrite(&sz, 4, 1, f); fwrite("WAVEfmt ", 1, 8, f); fwrite(&k, 4, 1, f); fwrite(&one, 2, 1, f); fwrite(&one, 2, 1, f); fwrite(&r, 4, 1, f); fwrite(&br, 4, 1, f); fwrite(&two, 2, 1, f); fwrite(&b16, 2, 1, f); fwrite("data", 1, 4, f); fwrite(&n, 4, 1, f);
        for (float x : all) { int16_t q = (int16_t) (std::max(-1.f, std::min(1.f, x)) * 32767); fwrite(&q, 2, 1, f); } fclose(f);
    }
    mouth_close(m);
}
