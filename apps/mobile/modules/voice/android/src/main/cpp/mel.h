// What the Bengali ears look at: 80 bands of sound every 10 ms, the way NVIDIA NeMo
// prepares them (AI4Bharat's IndicConformer was trained on exactly these).
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <complex>
#include <cstdint>
#include <vector>

class Mel {
public:
    static constexpr int bands = 80, size = 512, hop = 160, width = 400;

    Mel() {
        for (int i = 0; i < width; ++i) window_[(size_t) (i + (size - width) / 2)] = (float) (0.5 - 0.5 * std::cos(2 * M_PI * i / (width - 1)));
        for (int i = 0; i < size / 2; ++i) turn_[(size_t) i] = std::polar(1.f, (float) (-2 * M_PI * i / size));
        const auto hz = [](double m) { return m < 15 ? m * 200 / 3 : 1000 * std::exp((m - 15) * std::log(6.4) / 27); };
        const double top = 15 + std::log(8.0) / (std::log(6.4) / 27);
        std::array<double, bands + 2> p{};
        for (int i = 0; i < bands + 2; ++i) p[(size_t) i] = hz(top * i / (bands + 1));
        for (int b = 0; b < bands; ++b)
            for (int k = 0; k <= size / 2; ++k) {
                const double f = k * 16000.0 / size, lo = (f - p[b]) / (p[b + 1] - p[b]), hi = (p[b + 2] - f) / (p[b + 2] - p[b + 1]);
                bank_[(size_t) b][(size_t) k] = (float) (std::max(0.0, std::min(lo, hi)) * 2 / (p[b + 2] - p[b]));
            }
    }
    // Bands one after another, each `frames` long.
    std::vector<float> of(const int16_t * pcm, size_t n, int & frames) const {
        // A soft voice, or one far from the phone, is brought up first. Its loudest moments
        // count, not one click.
        std::vector<int> loud(n / 160 + 1);
        for (size_t i = 0; i < n; ++i) loud[i / 160] = std::max(loud[i / 160], std::abs((int) pcm[i]));
        std::vector<int> order = loud;
        const size_t nth = order.size() * 95 / 100;
        std::nth_element(order.begin(), order.begin() + (long) std::min(nth, order.size() - 1), order.end());
        const float gain = std::clamp(16000.f / (float) std::max(1, order[std::min(nth, order.size() - 1)]), 1.f, 60.f) / 32768;
        std::vector<float> x(n + size);
        for (size_t i = 0; i < n; ++i) x[i + size / 2] = gain * ((float) pcm[i] - (i ? 0.97f * (float) pcm[i - 1] : 0));
        frames = (int) (n / hop) + 1;
        std::vector<float> out((size_t) (bands * frames));
        std::array<std::complex<float>, size> s;
        for (int t = 0; t < frames; ++t) {
            for (int i = 0; i < size; ++i) s[(size_t) i] = x[(size_t) (t * hop + i)] * window_[(size_t) i];
            fft(s);
            std::array<float, size / 2 + 1> power;
            for (int k = 0; k <= size / 2; ++k) power[(size_t) k] = std::norm(s[(size_t) k]);
            for (int b = 0; b < bands; ++b) {
                float sum = 0;
                for (int k = 0; k <= size / 2; ++k) sum += power[(size_t) k] * bank_[(size_t) b][(size_t) k];
                out[(size_t) (b * frames + t)] = std::log(sum + 5.9604645e-8f);
            }
        }
        for (int b = 0; b < bands; ++b) {
            float * v = out.data() + b * frames;
            double mean = 0, var = 0;
            for (int t = 0; t < frames; ++t) mean += v[t];
            mean /= frames;
            for (int t = 0; t < frames; ++t) var += (v[t] - mean) * (v[t] - mean);
            const double sd = std::sqrt(var / std::max(1, frames - 1)) + 1e-5;
            for (int t = 0; t < frames; ++t) v[t] = (float) ((v[t] - mean) / sd);
        }
        return out;
    }

private:
    std::array<float, size> window_{};
    std::array<std::complex<float>, size / 2> turn_{};
    std::array<std::array<float, size / 2 + 1>, bands> bank_{};

    void fft(std::array<std::complex<float>, size> & s) const {
        for (int i = 1, j = 0; i < size; ++i) {
            int bit = size >> 1;
            for (; j & bit; bit >>= 1) j ^= bit;
            j ^= bit;
            if (i < j) std::swap(s[(size_t) i], s[(size_t) j]);
        }
        for (int len = 2; len <= size; len <<= 1)
            for (int i = 0; i < size; i += len)
                for (int k = 0; k < len / 2; ++k) {
                    const auto a = s[(size_t) (i + k)], b = s[(size_t) (i + k + len / 2)] * turn_[(size_t) (k * (size / len))];
                    s[(size_t) (i + k)] = a + b;
                    s[(size_t) (i + k + len / 2)] = a - b;
                }
    }
};
