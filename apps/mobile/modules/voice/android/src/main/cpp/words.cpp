#include "words.h"
#include "whisper/whisper.h"

#include <algorithm>

struct Words { whisper_context * ctx; int threads; };

Words * words_open(const std::string & model, int threads) {
    whisper_log_set([](ggml_log_level, const char *, void *) {}, nullptr);
    auto p = whisper_context_default_params();
    p.use_gpu = false;
    p.flash_attn = true;
    auto * ctx = whisper_init_from_file_with_params(model.c_str(), p);
    return ctx ? new Words{ctx, threads} : nullptr;
}
std::string words_heard(Words * w, const std::vector<int16_t> & pcm, const std::string & language, std::atomic<bool> & stop) {
    std::vector<float> sound(pcm.size());
    float most = 0.02f;
    for (size_t i = 0; i < pcm.size(); ++i) most = std::max(most, std::abs(sound[i] = pcm[i] / 32768.f));
    // Someone speaking softly, or far from the phone.
    if (most < 0.5f) for (auto & x : sound) x *= std::min(8.f, 0.5f / most);
    // Whisper refuses sounds shorter than a second.
    sound.resize(std::max(sound.size() + 3200, (size_t) 20000));
    auto p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    p.n_threads = w->threads;
    p.language = language.c_str();
    p.no_context = p.no_timestamps = p.single_segment = p.suppress_nst = true;
    p.print_progress = p.print_realtime = p.print_timestamps = p.print_special = false;
    // It normally reads thirty seconds every time. This reads what was said and a
    // little more, which gives the same words several times sooner.
    p.audio_ctx = std::clamp((int) (sound.size() / 320) + 128, 256, 1500);
    // A loop is the model stuck, not someone speaking.
    p.max_tokens = 24 + (int) (sound.size() / 16000) * 24;
    p.abort_callback = [](void * s) { return ((std::atomic<bool> *) s)->load(); };
    p.abort_callback_user_data = &stop;
    std::string out;
    if (whisper_full(w->ctx, p, sound.data(), (int) sound.size()) || stop) return out;
    for (int i = 0; i < whisper_full_n_segments(w->ctx); ++i)
        if (whisper_full_get_segment_no_speech_prob(w->ctx, i) < 0.8f) out += whisper_full_get_segment_text(w->ctx, i);
    return out;
}
void words_close(Words * w) {
    if (w) whisper_free(w->ctx);
    delete w;
}
