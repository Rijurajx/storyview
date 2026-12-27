// Firefly's own small speaking engine over ZONOS3-Mini: text in, 44.1 kHz mono out, piece by piece.
#pragma once
#include <functional>
#include <map>
#include <string>
#include <vector>

struct Mouth;
struct Saying {
    std::string text;                          // already written the way it is spoken (no digits)
    std::vector<float> speaker;                // 192 numbers that describe the voice
    std::map<std::string, double> feeling;     // steering direction -> dose
    double rate = 0;                           // UTF-8 bytes per second; 0 lets the voice choose
    unsigned seed = 1;
};
// Return false to stop speaking at once.
using Heard = std::function<bool(const float * pcm, size_t n)>;

Mouth * mouth_open(const std::string & words, const std::string & sound, const std::string & steer, int threads,
                   bool gpu, std::string & err);
bool mouth_say(Mouth * m, const Saying & s, const Heard & on, std::string & err);
void mouth_close(Mouth * m);
// The voice Firefly speaks with (firefly.cpp).
const std::vector<float> & mouth_firefly();
