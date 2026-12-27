#include "mouth.h"

#include "ggml-cpu.h"
#include "zac.h"
#include "zonos3-steer.h"
#include "zonos3.h"

#include <algorithm>
#include <condition_variable>
#include <mutex>
#include <optional>
#include <thread>

struct Mouth {
    zonos3_model words;
    zac_model sound;
    zonos3_steer_bundle steer;
    bool steered = false;
};

static int characters(const std::string & s) {
    return (int) std::count_if(s.begin(), s.end(), [](char c) { return (c & 0xC0) != 0x80; });
}

Mouth * mouth_open(const std::string & words, const std::string & sound, const std::string & steer, int threads,
                   bool gpu, std::string & err) {
    auto * m = new Mouth();
    if (!zonos3_model_load(m->words, words.c_str(), gpu) || !zac_load(m->sound, sound.c_str(), gpu)) {
        err = "The voice could not be opened.";
        mouth_close(m);
        return nullptr;
    }
    if (!gpu && threads > 0) {
        ggml_backend_cpu_set_n_threads(m->words.backend, threads);
        ggml_backend_cpu_set_n_threads(m->sound.backend, threads);
    }
    if (!steer.empty()) m->steered = zonos3_steer_load(m->steer, steer.c_str(), m->words, err);
    return m;
}

void mouth_close(Mouth * m) {
    if (!m) return;
    zac_free(m->sound);
    zonos3_model_free(m->words);
    delete m;
}

bool mouth_say(Mouth * m, const Saying & s, const Heard & on, std::string & err) {
    std::vector<float> speaker = s.speaker;
    zonos3_steering steering;
    if (m->steered && !s.feeling.empty()) {
        std::optional<zonos3_steer_release_frames> release;
        const double unset = NAN;
        if (!zonos3_steer_request_release(&m->steer, unset, unset, unset, ZONOS3_FRAME_RATE, release, err) ||
            !zonos3_steer_resolve(m->steer, s.feeling, {}, characters(s.text), ZONOS3_STEER_FRAMES_PER_CHAR,
                                  speaker.empty() ? nullptr : &speaker, steering, err, release ? &*release : nullptr))
            return false;
    }
    zonos3_prompt_options opt;
    if (!speaker.empty()) opt.speaker_embedding = speaker.data();
    if (s.rate > 0) {
        for (uint32_t n : m->words.hp.cond_bucket_counts) opt.condition_buckets.push_back((int32_t) n);
        const int i = zonos3_condition_index(m->words, "speaking_rate");
        if (i >= 0) opt.condition_buckets[i] = zonos3_condition_bucket(m->words, i, s.rate);
    }
    zonos3_prompt prompt;
    if (!zonos3_build_prompt(m->words, s.text, opt, prompt, &err)) return false;

    // Words become codes on this thread; a second thread turns codes into sound as soon as a few frames are whole.
    const int ncb = m->sound.n_codebooks, pre = prompt.prefill_frames;
    const size_t frame = (size_t) zac_samples_per_frame(m->sound);
    std::vector<int32_t> codes = zonos3_prefill_codes(m->words, prompt);
    std::mutex lock;
    std::condition_variable wake;
    bool ended = false, stopped = false, broken = false;
    int end = -1;
    std::thread voice([&] {
        zac_stream stream;
        size_t skip = (size_t) pre * frame;
        const float gain = zac_output_gain(m->sound, -1);
        for (;;) {
            std::vector<int32_t> rows;
            bool last;
            int upto;
            {
                std::unique_lock<std::mutex> l(lock);
                wake.wait(l, [&] {
                    const int whole = (int) codes.size() / ncb - (ncb - 1);
                    const int need = std::min(15, std::max(3, stream.n_done - pre));
                    return ended || stopped || whole - stream.n_done >= need + (stream.n_done ? 0 : pre);
                });
                if (stopped) return;
                last = ended;
                upto = (int) codes.size() / ncb - (ncb - 1);
                if (last && end >= 0) upto = std::min(upto, end);
                rows = codes;
            }
            std::vector<float> pcm;
            bool ok = upto <= stream.n_done || zac_stream_decode(m->sound, stream, rows.data(), (int) rows.size() / ncb, upto, pcm);
            if (ok && last && stream.n_done > 0) ok = zac_stream_flush(m->sound, stream, pcm);
            const size_t drop = std::min(skip, pcm.size());
            skip -= drop;
            for (size_t i = drop; i < pcm.size(); ++i) pcm[i] *= gain;
            zonos3_soft_limit(pcm.data() + drop, pcm.size() - drop);
            const bool more = ok && (pcm.size() == drop || on(pcm.data() + drop, pcm.size() - drop));
            if (!more || last) {
                std::lock_guard<std::mutex> l(lock);
                broken = !ok;
                stopped = true;
                return;
            }
        }
    });

    zonos3_sampling sampling;
    sampling.seed = s.seed;
    std::vector<int32_t> made;
    int eos = -1;
    // Speech is never far longer than its text, so a voice that loses its way is cut off.
    const int most = std::min(700, 60 + characters(s.text) * 4);
    const int count = zonos3_generate(m->words, prompt, most, sampling, 1.0f, made, eos, true, nullptr,
                                      [&](int, const int32_t * c, int n) {
                                          std::lock_guard<std::mutex> l(lock);
                                          codes.insert(codes.end(), c, c + n);
                                          wake.notify_one();
                                          return !stopped;
                                      },
                                      &steering);
    {
        std::lock_guard<std::mutex> l(lock);
        ended = true;
        end = eos;
    }
    wake.notify_one();
    voice.join();
    if (count < 0 || broken) {
        err = "The voice lost its way.";
        return false;
    }
    return true;
}
